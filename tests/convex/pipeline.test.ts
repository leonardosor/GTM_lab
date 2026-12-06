// The shared BDR pipeline: the prospect pick list, and lead records saved with
// compare-and-set so a stale edit can't silently overwrite a newer one.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import { lead, setup, SECRET } from "./setup";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-06T15:00:00Z") }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const pick = (t: ReturnType<typeof setup>, propertyId: string, picked = true, visitorKey = "v1") =>
  t.mutation(api.pipeline.setProspect, { secret: SECRET, visitorKey, propertyId, picked, by: "Ana" });
const get = (t: ReturnType<typeof setup>) => t.query(api.pipeline.get, { secret: SECRET });

describe("pipeline.setProspect", () => {
  test("adds prospects in the order they were picked", async () => {
    const t = setup();
    await pick(t, "p2");
    vi.advanceTimersByTime(1_000);
    await pick(t, "p1");
    expect((await get(t)).prospects).toEqual(["p2", "p1"]);
  });

  test("picking twice keeps one entry; unpicking removes it", async () => {
    const t = setup();
    await pick(t, "p1");
    await pick(t, "p1");
    expect((await get(t)).prospects).toEqual(["p1"]);
    await pick(t, "p1", false);
    expect((await get(t)).prospects).toEqual([]);
    // Unpicking something not in the list is a no-op.
    await pick(t, "p9", false);
    expect((await get(t)).prospects).toEqual([]);
  });

  test("limits a visitor to 30 writes a minute", async () => {
    const t = setup();
    for (let i = 0; i < 30; i++) await pick(t, `p${i}`);
    await expect(pick(t, "p30")).rejects.toThrow();
    // Another visitor is unaffected.
    await pick(t, "p31", true, "v2");
    expect((await get(t)).prospects).toHaveLength(31);
  });
});

describe("pipeline.upsertLead", () => {
  const save = (t: ReturnType<typeof setup>, l: ReturnType<typeof lead>, expectedUpdatedAt: number | null, by = "Ana") =>
    t.mutation(api.pipeline.upsertLead, { secret: SECRET, visitorKey: "v1", propertyId: "p1", lead: l, by, expectedUpdatedAt });

  test("creates a lead when none exists and the caller expects none", async () => {
    const t = setup();
    const res = await save(t, lead("contacted"), null);
    expect(res).toMatchObject({ ok: true, by: "Ana" });
    const state = await get(t);
    expect(state.leads.p1.status).toBe("contacted");
    expect(state.updatedAt.p1).toEqual({ at: res.ok ? res.updatedAt : -1, by: "Ana" });
  });

  test("updates when the caller saw the latest version", async () => {
    const t = setup();
    const first = await save(t, lead("contacted"), null);
    vi.advanceTimersByTime(1_000);
    const second = await save(t, lead("qualified"), first.ok ? first.updatedAt : null, "Ben");
    expect(second).toMatchObject({ ok: true, by: "Ben" });
    expect((await get(t)).leads.p1.status).toBe("qualified");
  });

  test("refuses a stale edit and returns the current lead instead", async () => {
    const t = setup();
    const first = await save(t, lead("contacted"), null);
    vi.advanceTimersByTime(1_000);
    await save(t, lead("qualified"), first.ok ? first.updatedAt : null, "Ben");
    // Ana still holds the first version.
    const stale = await save(t, lead("new"), first.ok ? first.updatedAt : null);
    expect(stale).toMatchObject({ ok: false, by: "Ben", lead: { status: "qualified" } });
    expect((await get(t)).leads.p1.status).toBe("qualified");
  });

  test("refuses to create over a lead someone else just created", async () => {
    const t = setup();
    await save(t, lead("contacted"), null, "Ben");
    const res = await save(t, lead("new"), null);
    expect(res).toMatchObject({ ok: false, by: "Ben", lead: { status: "contacted" } });
  });
});
