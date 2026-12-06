// Team-shared quotes: newest first, saved with compare-and-set.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import { quote, setup, SECRET } from "./setup";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-06T15:00:00Z") }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const save = (t: ReturnType<typeof setup>, number: string, expectedUpdatedAt: number | null, notes = "", visitorKey = "v1") =>
  t.mutation(api.quotes.save, { secret: SECRET, visitorKey, quote: quote(number, notes), by: "Ana", expectedUpdatedAt });
const list = (t: ReturnType<typeof setup>) => t.query(api.quotes.list, { secret: SECRET });

describe("quotes", () => {
  test("lists saved quotes newest first", async () => {
    const t = setup();
    await save(t, "Q-1", null);
    vi.advanceTimersByTime(1_000);
    await save(t, "Q-2", null);
    expect((await list(t)).map((q) => q.quoteId)).toEqual(["Q-2", "Q-1"]);
  });

  test("updating a quote moves it to the top", async () => {
    const t = setup();
    const q1 = await save(t, "Q-1", null);
    vi.advanceTimersByTime(1_000);
    await save(t, "Q-2", null);
    vi.advanceTimersByTime(1_000);
    expect(await save(t, "Q-1", q1.ok ? q1.updatedAt : null, "revised")).toMatchObject({ ok: true });
    const quotes = await list(t);
    expect(quotes.map((q) => q.quoteId)).toEqual(["Q-1", "Q-2"]);
    expect(quotes[0].quote.notes).toBe("revised");
  });

  test("refuses a stale save and returns the current quote", async () => {
    const t = setup();
    const q1 = await save(t, "Q-1", null);
    vi.advanceTimersByTime(1_000);
    await save(t, "Q-1", q1.ok ? q1.updatedAt : null, "newer");
    const stale = await save(t, "Q-1", q1.ok ? q1.updatedAt : null, "older");
    expect(stale).toMatchObject({ ok: false, current: { quoteId: "Q-1", quote: { notes: "newer" } } });
  });

  test("refuses to create a quote number that already exists", async () => {
    const t = setup();
    await save(t, "Q-1", null, "first");
    expect(await save(t, "Q-1", null, "second")).toMatchObject({ ok: false, current: { quote: { notes: "first" } } });
  });

  test("returns at most 100 quotes", async () => {
    const t = setup();
    await t.run(async (ctx) => {
      for (let i = 0; i < 120; i++) await ctx.db.insert("quotes", { quoteId: `Q-${i}`, quote: quote(`Q-${i}`), updatedBy: "seed", updatedAt: i });
    });
    const quotes = await list(t);
    expect(quotes).toHaveLength(100);
    expect(quotes[0].quoteId).toBe("Q-119");
  });

  test("limits a visitor to 30 writes a minute", async () => {
    const t = setup();
    for (let i = 0; i < 30; i++) await save(t, `Q-${i}`, null);
    await expect(save(t, "Q-30", null)).rejects.toThrow();
    expect(await save(t, "Q-31", null, "", "v2")).toMatchObject({ ok: true });
  });
});
