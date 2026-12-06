import { CRITERIA, CRITERION_GROUPS, SEGMENTS, type CriterionGroup } from "../data/segments.ts";
import { MOTIONS } from "../data/motions.ts";
import { QUESTIONS } from "../data/questions.ts";
import { typesForSegments } from "./ll97.ts";
import type { WorkbenchState } from "./store.tsx";

// Fit score out of 100: weighted fit ÷ (total weight × max fit of 5). `parts`
// splits the unrounded score by criterion group, so the parts sum to it.
export function rankSegments(state: WorkbenchState) {
  const totalWeight = CRITERIA.reduce((a, c) => a + (state.weights[c.id] ?? 0), 0) || 1;
  return SEGMENTS.map((seg) => {
    const scores = state.segmentScores[seg.id] ?? seg.scores;
    const parts = Object.fromEntries(CRITERION_GROUPS.map((g) => [g.id, 0])) as Record<CriterionGroup, number>;
    for (const c of CRITERIA) parts[c.group] += (((state.weights[c.id] ?? 0) * (scores[c.id] ?? 0)) / (totalWeight * 5)) * 100;
    const raw = Object.values(parts).reduce((a, x) => a + x, 0);
    return { seg, score: Math.round(raw), parts };
  }).sort((a, b) => b.score - a.score);
}

// LL84 building types of the top three ICP segments: the default SAM.
export function icpSamTypes(state: WorkbenchState) {
  return typesForSegments(rankSegments(state).slice(0, 3).map((x) => x.seg.id));
}

// Quadrant position, each 1–5: value = weighted fit on owner and operator
// criteria; ease = weighted fit on sales and capital criteria.
export function segmentPositions(state: WorkbenchState) {
  const avg = (segId: string, groups: CriterionGroup[]) => {
    const scores = state.segmentScores[segId] ?? SEGMENTS.find((x) => x.id === segId)!.scores;
    const cs = CRITERIA.filter((c) => groups.includes(c.group));
    const w = cs.reduce((a, c) => a + (state.weights[c.id] ?? 0), 0);
    return w > 0 ? cs.reduce((a, c) => a + (state.weights[c.id] ?? 0) * (scores[c.id] ?? 0), 0) / w : 3;
  };
  return SEGMENTS.map((seg) => ({ seg, value: avg(seg.id, ["owner", "operator"]), ease: avg(seg.id, ["sales", "capital"]) }));
}

export function rankMotions(state: WorkbenchState) {
  return MOTIONS.map((m) => {
    const s = state.motionScores[m.id] ?? { speed: m.speed, scale: m.scale };
    return { motion: m, ...s, total: s.speed * s.scale };
  }).sort((a, b) => b.total - a.total);
}

export function pressureSummary(state: WorkbenchState) {
  let red = 0;
  let amber = 0;
  let green = 0;
  for (const q of QUESTIONS) {
    const rag = state.answers[q.id]?.rag;
    if (rag === "red") red++;
    else if (rag === "amber") amber++;
    else if (rag === "green") green++;
  }
  const unrated = QUESTIONS.length - red - amber - green;
  const blockers = QUESTIONS.filter((q) => {
    const rag = state.answers[q.id]?.rag;
    return rag === "red" || rag == null;
  });
  return { red, amber, green, unrated, blockers };
}
