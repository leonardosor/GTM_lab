import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { parseWorkbenchState } from "../src/lib/workbench-state.ts";

// parseWorkbenchState is the guard between untrusted browser input and the AI
// co-author (/api/orchestrate). These tests pin the cases from issue #10.

const validState = (patch: Record<string, unknown> = {}) => ({
  weights: { proof: 2, market: 3 },
  segmentScores: { seg1: { proof: 4, market: 5 } },
  motionScores: { direct: { speed: 3, scale: 4 } },
  primaryMotion: "direct",
  answers: {
    q1: { answer: "Pilots in two buildings", evidence: "LOI on file", rag: "green" },
    q2: { answer: "", evidence: "", rag: null },
  },
  ...patch,
});

describe("parseWorkbenchState rejects untrusted shapes", () => {
  test("returns null for undefined, a string, and an array", () => {
    assert.equal(parseWorkbenchState(undefined), null);
    assert.equal(parseWorkbenchState("workbench"), null);
    assert.equal(parseWorkbenchState([]), null);
    assert.equal(parseWorkbenchState(null), null);
  });

  test("returns null when required fields are missing", () => {
    assert.equal(parseWorkbenchState({}), null);
    const { primaryMotion: _dropped, ...missingMotion } = validState();
    assert.equal(parseWorkbenchState(missingMotion), null);
    const { answers: _droppedAnswers, ...missingAnswers } = validState();
    assert.equal(parseWorkbenchState(missingAnswers), null);
  });

  test("returns null when an answer's rag is not red, amber, green or null", () => {
    const bad = validState({
      answers: { q1: { answer: "x", evidence: "y", rag: "blue" } },
    });
    assert.equal(parseWorkbenchState(bad), null);
  });

  test("returns null for non-finite numbers in scores", () => {
    assert.equal(parseWorkbenchState(validState({ weights: { proof: Number.NaN } })), null);
    assert.equal(parseWorkbenchState(validState({ weights: { proof: Number.POSITIVE_INFINITY } })), null);
  });
});

describe("parseWorkbenchState accepts and normalizes valid states", () => {
  test("accepts a valid state and keeps unknown extra fields (passthrough)", () => {
    const parsed = parseWorkbenchState(validState({ futureField: { nested: true } }));
    assert.ok(parsed);
    assert.equal(parsed.primaryMotion, "direct");
    assert.deepEqual((parsed as Record<string, unknown>).futureField, { nested: true });
  });

  test("planDraft and redTeam are always present, even when missing in the input", () => {
    const parsed = parseWorkbenchState(validState());
    assert.ok(parsed);
    assert.deepEqual(parsed.planDraft, { decision: "", risks: [], nextSteps: [], notes: {}, updatedAt: null });
    assert.deepEqual(parsed.redTeam, { paybackHurdleYears: 7, ai: null, responses: {} });
  });

  test("a partial planDraft keeps what it has and fills the rest", () => {
    const parsed = parseWorkbenchState(validState({ planDraft: { decision: "Pilot first" } }));
    assert.ok(parsed);
    assert.equal(parsed.planDraft.decision, "Pilot first");
    assert.deepEqual(parsed.planDraft.risks, []);
    assert.deepEqual(parsed.planDraft.nextSteps, []);
  });

  test("econ stays absent when the input has none", () => {
    const parsed = parseWorkbenchState(validState());
    assert.ok(parsed);
    assert.equal(parsed.econ, undefined);
  });

  test("econ without a savingsBasis keeps its own percentages (building basis)", () => {
    const parsed = parseWorkbenchState(
      validState({ econ: { savingsLow: 10, savingsBase: 12, savingsHigh: 14 } }),
    );
    assert.ok(parsed?.econ);
    assert.equal(parsed.econ.savingsBasis, "building");
    assert.equal(parsed.econ.savingsBase, 12);
    // Untouched fields fall back to DEFAULT_ECON.
    assert.equal(parsed.econ.glassSqft, 60_000);
  });

  test("econ holding the old 15/20/30 defaults derives the glass basis", () => {
    const parsed = parseWorkbenchState(
      validState({ econ: { savingsLow: 15, savingsBase: 20, savingsHigh: 30 } }),
    );
    assert.ok(parsed?.econ);
    assert.equal(parsed.econ.savingsBasis, "glass");
    // $2 / $3.50 / $5.50 per ft² over 60,000 ft² of glass on a $2.4M bill.
    assert.equal(parsed.econ.savingsLow, 5);
    assert.equal(parsed.econ.savingsBase, 8.8);
    assert.equal(parsed.econ.savingsHigh, 13.8);
  });

  test("an explicit glass basis re-derives percentages from the glass area", () => {
    const parsed = parseWorkbenchState(
      validState({ econ: { savingsBasis: "glass", glassSqft: 10_000, energySpend: 1_000_000 } }),
    );
    assert.ok(parsed?.econ);
    assert.equal(parsed.econ.savingsBasis, "glass");
    assert.equal(parsed.econ.savingsBase, 3.5);
  });
});
