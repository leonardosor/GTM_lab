// The AI ledger caps spend: a call reserves its worst-case tokens against the
// shared daily budget (after per-visitor rate limits), then settles to actual use.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import { setup, SECRET } from "./setup";

const DAY = "2026-12-06";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-06T15:00:00Z") }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const reserve = (t: ReturnType<typeof setup>, o: { visitorKey?: string; day?: string; estimate?: number; cap?: number } = {}) =>
  t.mutation(api.aiUsage.reserve, { secret: SECRET, visitorKey: o.visitorKey ?? "visitor-a", day: o.day ?? DAY, estimate: o.estimate ?? 100, cap: o.cap ?? 1_000 });

const ledger = (t: ReturnType<typeof setup>, day = DAY) =>
  t.run((ctx) => ctx.db.query("aiUsage").withIndex("by_day", (q) => q.eq("day", day)).unique());

describe("aiUsage.reserve", () => {
  test("records the first reservation of the day, then adds to it", async () => {
    const t = setup();
    expect(await reserve(t, { estimate: 100 })).toEqual({ ok: true });
    expect(await reserve(t, { estimate: 250 })).toEqual({ ok: true });
    expect(await ledger(t)).toMatchObject({ tokens: 350, requests: 2 });
  });

  test("refuses a call whose estimate would overshoot the cap, and records nothing", async () => {
    const t = setup();
    await reserve(t, { estimate: 900, cap: 1_000 });
    expect(await reserve(t, { estimate: 101, cap: 1_000 })).toEqual({ ok: false, reason: "budget", retryAfterMs: 0 });
    expect(await ledger(t)).toMatchObject({ tokens: 900, requests: 1 });
    // Exactly filling the cap is allowed.
    expect(await reserve(t, { estimate: 100, cap: 1_000 })).toEqual({ ok: true });
  });

  test("a budget refusal doesn't use up the visitor's rate limit", async () => {
    const t = setup();
    await reserve(t, { estimate: 1_000, cap: 1_000 });
    for (let i = 0; i < 10; i++) expect((await reserve(t, { estimate: 1, cap: 1_000 })).ok).toBe(false);
    // Budget for a new day: the visitor still has 5 of 6 calls left this minute.
    for (let i = 0; i < 5; i++) expect(await reserve(t, { day: "2026-12-07", estimate: 1 })).toEqual({ ok: true });
  });

  test("each day has its own budget", async () => {
    const t = setup();
    await reserve(t, { estimate: 1_000, cap: 1_000 });
    expect(await reserve(t, { day: "2026-12-07", estimate: 1_000, cap: 1_000 })).toEqual({ ok: true });
  });

  test("limits a visitor to 6 calls a minute, without charging the refused call", async () => {
    const t = setup();
    for (let i = 0; i < 6; i++) expect(await reserve(t, { estimate: 10 })).toEqual({ ok: true });
    const refused = await reserve(t, { estimate: 10 });
    expect(refused).toMatchObject({ ok: false, reason: "rate" });
    expect(refused.ok === false && refused.retryAfterMs).toBeGreaterThan(0);
    expect(await ledger(t)).toMatchObject({ tokens: 60, requests: 6 });
  });

  test("rate limits are per visitor", async () => {
    const t = setup();
    for (let i = 0; i < 6; i++) await reserve(t, { visitorKey: "visitor-a", estimate: 1 });
    expect((await reserve(t, { visitorKey: "visitor-a", estimate: 1 })).ok).toBe(false);
    expect(await reserve(t, { visitorKey: "visitor-b", estimate: 1 })).toEqual({ ok: true });
  });

  test("the minute limit resets after a minute", async () => {
    const t = setup();
    for (let i = 0; i < 6; i++) await reserve(t, { estimate: 1 });
    expect((await reserve(t, { estimate: 1 })).ok).toBe(false);
    vi.advanceTimersByTime(61_000);
    expect(await reserve(t, { estimate: 1 })).toEqual({ ok: true });
  });

  test("limits a visitor to 25 calls a day", async () => {
    const t = setup();
    let ok = 0;
    for (let minute = 0; minute < 6; minute++) {
      for (let i = 0; i < 6; i++) if ((await reserve(t, { estimate: 1, cap: 1_000_000 })).ok) ok++;
      vi.advanceTimersByTime(61_000);
    }
    expect(ok).toBe(25);
    expect(await reserve(t, { estimate: 1, cap: 1_000_000 })).toMatchObject({ ok: false, reason: "rate" });
  });
});

describe("aiUsage.settle", () => {
  test("swaps the reservation for the tokens actually used", async () => {
    const t = setup();
    await reserve(t, { estimate: 500 });
    await t.mutation(api.aiUsage.settle, { secret: SECRET, day: DAY, estimate: 500, actual: 120 });
    expect(await ledger(t)).toMatchObject({ tokens: 120, requests: 1 });
  });

  test("never goes below zero, and ignores a negative actual", async () => {
    const t = setup();
    await reserve(t, { estimate: 100 });
    await t.mutation(api.aiUsage.settle, { secret: SECRET, day: DAY, estimate: 500, actual: -50 });
    expect(await ledger(t)).toMatchObject({ tokens: 0 });
  });

  test("does nothing when the day has no ledger row", async () => {
    const t = setup();
    await t.mutation(api.aiUsage.settle, { secret: SECRET, day: DAY, estimate: 100, actual: 50 });
    expect(await ledger(t)).toBeNull();
  });
});
