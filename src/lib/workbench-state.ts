import { z } from "zod";
import type { WorkbenchState } from "./store.tsx";
import { applySavingsBasis, DEFAULT_ECON, savedSavingsBasis } from "./economics.ts";
import { mergePlanDraft } from "./plan-draft.ts";
import { mergeRedTeam } from "./red-team.ts";

// The guard between untrusted browser input and the AI co-author. Kept in its
// own module (relative .ts imports, like scoring.ts) so node --test can load
// it without the @/ alias or the agent builder in orchestration.ts.
const stateSchema = z.object({
  weights: z.record(z.string(), z.number().finite()),
  segmentScores: z.record(z.string(), z.record(z.string(), z.number().finite())),
  motionScores: z.record(z.string(), z.object({ speed: z.number().finite(), scale: z.number().finite() })),
  primaryMotion: z.string(),
  answers: z.record(
    z.string(),
    z.object({ answer: z.string(), evidence: z.string(), rag: z.enum(["red", "amber", "green"]).nullable() }),
  ),
}).passthrough();

export function parseWorkbenchState(input: unknown): WorkbenchState | null {
  const result = stateSchema.safeParse(input);
  if (!result.success) return null;
  const state = result.data as WorkbenchState;
  return {
    ...state,
    // Older clients may send savings without a basis; derive it as the store does.
    ...(state.econ ? { econ: applySavingsBasis({ ...DEFAULT_ECON, ...state.econ, savingsBasis: savedSavingsBasis(state.econ) }) } : {}),
    planDraft: mergePlanDraft(state.planDraft),
    redTeam: mergeRedTeam(state.redTeam),
  };
}

export { stateSchema as agentWorkbenchStateSchema };
