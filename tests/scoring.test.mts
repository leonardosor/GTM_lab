import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { CRITERIA, CRITERION_GROUPS, SEGMENTS } from "../src/data/segments.ts";
import { MOTIONS } from "../src/data/motions.ts";
import { QUESTIONS } from "../src/data/questions.ts";
import { typesForSegments } from "../src/lib/ll97.ts";
import { icpSamTypes, pressureSummary, rankMotions, rankSegments, segmentPositions } from "../src/lib/scoring.ts";
import type { WorkbenchState } from "../src/lib/store.tsx";

const makeState = (patch: Partial<Pick<WorkbenchState, "weights" | "segmentScores" | "motionScores" | "answers">> = {}): WorkbenchState =>
  ({
    weights: Object.fromEntries(CRITERIA.map((c) => [c.id, c.weight])),
    segmentScores: Object.fromEntries(SEGMENTS.map((s) => [s.id, { ...s.scores }])),
    motionScores: Object.fromEntries(MOTIONS.map((m) => [m.id, { speed: m.speed, scale: m.scale }])),
    answers: {},
    ...patch,
  }) as WorkbenchState;

describe("rankSegments", () => {
  test("returns every segment once, sorted descending by score with parts summing to raw score", () => {
    const ranked = rankSegments(makeState());
    assert.equal(ranked.length, SEGMENTS.length);
    assert.deepEqual(new Set(ranked.map((r) => r.seg.id)), new Set(SEGMENTS.map((s) => s.id)));

    const groupIds = CRITERION_GROUPS.map((g) => g.id);
    for (let i = 0; i < ranked.length; i++) {
      const { score, parts } = ranked[i];
      assert.ok(score >= 0 && score <= 100, `score out of range: ${score}`);
      assert.deepEqual(Object.keys(parts).sort(), [...groupIds].sort());
      const partsSum = Object.values(parts).reduce((a, b) => a + b, 0);
      assert.equal(Math.round(partsSum), score);
      if (i > 0) assert.ok(ranked[i - 1].score >= score, "rankings should be sorted descending");
    }
  });

  test("falls back to default segment scores and handles zero total weight", () => {
    const withEmptyScores = rankSegments(makeState({ segmentScores: {} }));
    const withDefaultScores = rankSegments(makeState());
    assert.deepEqual(
      withEmptyScores.map((r) => [r.seg.id, r.score]),
      withDefaultScores.map((r) => [r.seg.id, r.score]),
    );

    const zeroWeights = Object.fromEntries(CRITERIA.map((c) => [c.id, 0]));
    const zeroRanked = rankSegments(makeState({ weights: zeroWeights }));
    assert.ok(zeroRanked.every((r) => r.score === 0 && Object.values(r.parts).every((p) => p === 0)));
  });

  test("changing segment scores or criterion weights moves rankings as expected", () => {
    const state = makeState();
    const baseline = rankSegments(state);
    const last = baseline[baseline.length - 1].seg.id;

    const boosted = rankSegments(
      makeState({
        segmentScores: {
          ...state.segmentScores,
          [last]: Object.fromEntries(CRITERIA.map((c) => [c.id, 5])),
        },
      }),
    );
    assert.equal(boosted[0].seg.id, last);
    assert.equal(boosted[0].score, 100);

    // Weighting only a single criterion should put the highest-scoring segment on that criterion at the top.
    const onlyHeritage = Object.fromEntries(CRITERIA.map((c) => [c.id, c.id === "heritage" ? 5 : 0]));
    const heritageRanked = rankSegments(makeState({ weights: onlyHeritage }));
    const topHeritageScore = Math.max(...SEGMENTS.map((s) => s.scores.heritage ?? 0));
    assert.equal(heritageRanked[0].seg.scores.heritage, topHeritageScore);
  });
});

describe("icpSamTypes", () => {
  test("returns the LL84 building types for the top three ranked segments", () => {
    const state = makeState();
    const top3 = rankSegments(state)
      .slice(0, 3)
      .map((r) => r.seg.id);
    assert.deepEqual(icpSamTypes(state), typesForSegments(top3));
  });

  test("updates when different segments move into the top three", () => {
    const targetIds = new Set(["multifamily", "hotels", "k12"]);
    const segmentScores = Object.fromEntries(
      SEGMENTS.map((s) => [s.id, Object.fromEntries(CRITERIA.map((c) => [c.id, targetIds.has(s.id) ? 5 : 1]))]),
    );
    assert.deepEqual(icpSamTypes(makeState({ segmentScores })), ["Multifamily Housing", "Hotel", "K-12 School"]);
  });
});

describe("segmentPositions", () => {
  test("computes value (owner+operator) and ease (sales+capital) for every segment, defaulting to 3 when weights are zero", () => {
    const positions = segmentPositions(makeState());
    assert.equal(positions.length, SEGMENTS.length);
    assert.deepEqual(new Set(positions.map((p) => p.seg.id)), new Set(SEGMENTS.map((s) => s.id)));
    for (const p of positions) {
      assert.ok(p.value >= 1 && p.value <= 5, `${p.seg.id} value out of range: ${p.value}`);
      assert.ok(p.ease >= 1 && p.ease <= 5, `${p.seg.id} ease out of range: ${p.ease}`);
    }

    const zeroWeights = Object.fromEntries(CRITERIA.map((c) => [c.id, 0]));
    const zeroPos = segmentPositions(makeState({ weights: zeroWeights }));
    assert.ok(zeroPos.every((p) => p.value === 3 && p.ease === 3));
  });

  test("changing owner/operator scores moves value independently of ease, and vice versa", () => {
    const base = makeState();
    const segId = SEGMENTS[0].id;
    const before = segmentPositions(base).find((p) => p.seg.id === segId)!;

    const ownerOpOnly = Object.fromEntries(
      CRITERIA.map((c) => [c.id, c.group === "owner" || c.group === "operator" ? 5 : base.segmentScores[segId][c.id]]),
    );
    const afterValue = segmentPositions(makeState({ segmentScores: { ...base.segmentScores, [segId]: ownerOpOnly } })).find(
      (p) => p.seg.id === segId,
    )!;
    assert.equal(afterValue.value, 5);
    assert.equal(afterValue.ease, before.ease);

    const salesCapOnly = Object.fromEntries(
      CRITERIA.map((c) => [c.id, c.group === "sales" || c.group === "capital" ? 1 : base.segmentScores[segId][c.id]]),
    );
    const afterEase = segmentPositions(makeState({ segmentScores: { ...base.segmentScores, [segId]: salesCapOnly } })).find(
      (p) => p.seg.id === segId,
    )!;
    assert.equal(afterEase.ease, 1);
    assert.equal(afterEase.value, before.value);
  });
});

describe("rankMotions", () => {
  test("returns every motion once, sorted descending by speed * scale", () => {
    const ranked = rankMotions(makeState());
    assert.equal(ranked.length, MOTIONS.length);
    assert.deepEqual(new Set(ranked.map((r) => r.motion.id)), new Set(MOTIONS.map((m) => m.id)));
    for (let i = 0; i < ranked.length; i++) {
      assert.equal(ranked[i].total, ranked[i].speed * ranked[i].scale);
      if (i > 0) assert.ok(ranked[i - 1].total >= ranked[i].total, "motions should be sorted descending");
    }
  });

  test("falls back to default motion scores and re-ranks when motionScores change", () => {
    const withEmpty = rankMotions(makeState({ motionScores: {} }));
    const withDefault = rankMotions(makeState());
    assert.deepEqual(
      withEmpty.map((r) => [r.motion.id, r.total]),
      withDefault.map((r) => [r.motion.id, r.total]),
    );

    const lastId = withDefault[withDefault.length - 1].motion.id;
    const boosted = rankMotions(makeState({ motionScores: { ...makeState().motionScores, [lastId]: { speed: 5, scale: 5 } } }));
    assert.equal(boosted[0].motion.id, lastId);
    assert.equal(boosted[0].total, 25);
  });
});

describe("pressureSummary", () => {
  test("treats unanswered questions as unrated blockers", () => {
    const summary = pressureSummary(makeState());
    assert.equal(summary.red, 0);
    assert.equal(summary.amber, 0);
    assert.equal(summary.green, 0);
    assert.equal(summary.unrated, QUESTIONS.length);
    assert.equal(summary.blockers.length, QUESTIONS.length);
  });

  test("counts red, amber, green, unrated and lists red or null/missing as blockers", () => {
    const [q0, q1, q2, q3] = QUESTIONS;
    const summary = pressureSummary(
      makeState({
        answers: {
          [q0.id]: { answer: "a", evidence: "e", rag: "red" },
          [q1.id]: { answer: "a", evidence: "e", rag: "amber" },
          [q2.id]: { answer: "a", evidence: "e", rag: "green" },
          [q3.id]: { answer: "a", evidence: "e", rag: null },
        },
      }),
    );
    assert.equal(summary.red, 1);
    assert.equal(summary.amber, 1);
    assert.equal(summary.green, 1);
    assert.equal(summary.unrated, QUESTIONS.length - 3);
    assert.equal(summary.blockers.length, QUESTIONS.length - 2);
    assert.ok(summary.blockers.some((q) => q.id === q0.id));
    assert.ok(summary.blockers.some((q) => q.id === q3.id));
    assert.ok(!summary.blockers.some((q) => q.id === q1.id));
    assert.ok(!summary.blockers.some((q) => q.id === q2.id));
  });

  test("returns no blockers when every question is amber or green", () => {
    const answers = Object.fromEntries(
      QUESTIONS.map((q, i) => [q.id, { answer: "ok", evidence: "doc", rag: i % 2 === 0 ? ("green" as const) : ("amber" as const) }]),
    );
    const summary = pressureSummary(makeState({ answers }));
    assert.equal(summary.red, 0);
    assert.equal(summary.unrated, 0);
    assert.equal(summary.amber + summary.green, QUESTIONS.length);
    assert.deepEqual(summary.blockers, []);
  });
});
