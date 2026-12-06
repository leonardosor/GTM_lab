// The nightly demo reset clears shared demo data, but only where DEMO_RESET is
// "1": a private deployment must keep its pipeline and quotes.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { internal } from "../../convex/_generated/api";
import { budgetDay } from "../../convex/aiBudget";
import { lead, quote, setup } from "./setup";

const NOW = new Date("2026-12-06T09:00:00Z");
const daysAgo = (n: number) => budgetDay(new Date(NOW.getTime() - n * 86_400_000));

beforeEach(() => vi.useFakeTimers({ now: NOW }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function seed(t: ReturnType<typeof setup>, prospects = 3) {
  await t.run(async (ctx) => {
    for (let i = 0; i < prospects; i++) await ctx.db.insert("prospects", { propertyId: `p${i}`, addedBy: "seed", addedAt: i });
    await ctx.db.insert("leads", { propertyId: "p0", lead: lead(), updatedBy: "seed", updatedAt: 1 });
    await ctx.db.insert("quotes", { quoteId: "Q-1", quote: quote("Q-1"), updatedBy: "seed", updatedAt: 1 });
    for (const n of [0, 3, 6, 8, 30]) await ctx.db.insert("aiUsage", { day: daysAgo(n), tokens: 1, requests: 1, updatedAt: 1 });
  });
}

const counts = (t: ReturnType<typeof setup>) =>
  t.run(async (ctx) => ({
    prospects: (await ctx.db.query("prospects").collect()).length,
    leads: (await ctx.db.query("leads").collect()).length,
    quotes: (await ctx.db.query("quotes").collect()).length,
    aiDays: (await ctx.db.query("aiUsage").collect()).map((r) => r.day).sort(),
  }));

describe("demo.reset", () => {
  test("does nothing unless DEMO_RESET is 1", async () => {
    for (const demoReset of [undefined, "0", "true"]) {
      const t = setup({ demoReset });
      await seed(t);
      await t.mutation(internal.demo.reset, {});
      expect(await counts(t)).toMatchObject({ prospects: 3, leads: 1, quotes: 1 });
      expect((await counts(t)).aiDays).toHaveLength(5);
    }
  });

  test("clears prospects, leads and quotes, and keeps only the last week of AI usage", async () => {
    const t = setup({ demoReset: "1" });
    await seed(t);
    await t.mutation(internal.demo.reset, {});
    expect(await counts(t)).toEqual({ prospects: 0, leads: 0, quotes: 0, aiDays: [daysAgo(6), daysAgo(3), daysAgo(0)] });
  });

  test("works through more rows than one batch by scheduling itself again", async () => {
    const t = setup({ demoReset: "1" });
    await seed(t, 1_234);
    await t.mutation(internal.demo.reset, {});
    // One batch is 500 rows, so the first run leaves work behind...
    expect((await counts(t)).prospects).toBe(734);
    // ...and the follow-up runs finish it.
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await counts(t)).toEqual({ prospects: 0, leads: 0, quotes: 0, aiDays: [daysAgo(6), daysAgo(3), daysAgo(0)] });
  });
});
