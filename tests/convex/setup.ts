/// <reference types="vite/client" />
// Shared harness for the Convex backend tests: an in-memory Convex backend
// (convex-test) with the app's schema, functions and rate-limiter component.
import { convexTest } from "convex-test";
import rateLimiter from "@convex-dev/rate-limiter/test";
import { vi } from "vitest";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.*s");

export const SECRET = "test-server-secret";

export function setup({ secret = SECRET as string | undefined, demoReset = undefined as string | undefined } = {}) {
  vi.unstubAllEnvs();
  if (secret !== undefined) vi.stubEnv("APP_SERVER_SECRET", secret);
  else vi.stubEnv("APP_SERVER_SECRET", undefined);
  vi.stubEnv("DEMO_RESET", demoReset);
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}

export function lead(status: "new" | "contacted" | "qualified" = "new") {
  const item = { level: 0 as const, note: "" };
  return {
    status,
    contacts: [],
    bant: { budget: item, authority: item, need: item, timeline: item },
    intent: {},
    nextStep: "",
    nextDate: "",
    activities: [],
  };
}

export function quote(number: string, notes = "") {
  return {
    number,
    issuedOn: "2026-12-01",
    validDays: 30,
    preparedFor: "Test owner",
    notes,
    lines: [],
    taxMode: "exempt" as const,
    taxRatePct: 0,
    fees: [],
  };
}
