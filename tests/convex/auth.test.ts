// Every public Convex function must refuse callers without the server secret:
// they are reachable from the internet, and only the Next.js server holds it.
import { afterEach, describe, expect, test, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import { lead, quote, setup, SECRET } from "./setup";

afterEach(() => vi.unstubAllEnvs());

const calls = (secret: string) =>
  [
    ["pipeline.get", (t: ReturnType<typeof setup>) => t.query(api.pipeline.get, { secret })],
    ["pipeline.setProspect", (t: ReturnType<typeof setup>) =>
      t.mutation(api.pipeline.setProspect, { secret, visitorKey: "v", propertyId: "p1", picked: true, by: "x" })],
    ["pipeline.upsertLead", (t: ReturnType<typeof setup>) =>
      t.mutation(api.pipeline.upsertLead, { secret, visitorKey: "v", propertyId: "p1", lead: lead(), by: "x", expectedUpdatedAt: null })],
    ["quotes.list", (t: ReturnType<typeof setup>) => t.query(api.quotes.list, { secret })],
    ["quotes.save", (t: ReturnType<typeof setup>) =>
      t.mutation(api.quotes.save, { secret, visitorKey: "v", quote: quote("Q-1"), by: "x", expectedUpdatedAt: null })],
    ["aiUsage.reserve", (t: ReturnType<typeof setup>) =>
      t.mutation(api.aiUsage.reserve, { secret, visitorKey: "v", day: "2026-12-06", estimate: 10, cap: 100 })],
    ["aiUsage.settle", (t: ReturnType<typeof setup>) =>
      t.mutation(api.aiUsage.settle, { secret, day: "2026-12-06", estimate: 10, actual: 5 })],
  ] as const;

describe("server secret", () => {
  for (const [name, call] of calls("wrong-secret")) {
    test(`${name} rejects a wrong secret`, async () => {
      await expect(call(setup())).rejects.toThrow("Unauthorized");
    });
  }

  for (const [name, call] of calls("")) {
    test(`${name} rejects everyone when APP_SERVER_SECRET is unset`, async () => {
      await expect(call(setup({ secret: undefined }))).rejects.toThrow("Unauthorized");
    });
  }

  test("a rejected write changes nothing", async () => {
    const t = setup();
    await expect(
      t.mutation(api.pipeline.setProspect, { secret: "nope", visitorKey: "v", propertyId: "p1", picked: true, by: "x" }),
    ).rejects.toThrow("Unauthorized");
    expect((await t.query(api.pipeline.get, { secret: SECRET })).prospects).toEqual([]);
  });
});
