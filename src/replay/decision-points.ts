/**
 * claw-rsi v6.0.0-beta.1 — Decision-point registry (design §2.2).
 *
 * Every defaultChoice is anchored to an EXISTING implementation constant cited
 * in defaultValueSource (file:line, v5.8.1). Defaults serve exactly two
 * purposes: the beta.2 evaluator's current-strategy baseline anchor and value
 * bookkeeping. They are NEVER a backfill source for unobserved history —
 * unobserved points must be marked unannotatable (design §2.2 discipline).
 */

import type { DecisionChoice, DecisionPointId } from "./types.js";
import { DECISION_POINT_ID_LIST } from "./types.js";

export interface DecisionPointDescriptor {
  id: DecisionPointId;
  description: string;
  /** Value domain shape (prose; enforced per-point by isDecisionChoice). */
  valueDomain: string;
  /** Fresh default choice instance (callers must not mutate shared state). */
  defaultChoice(): DecisionChoice;
  /** Where the default comes from in the existing implementation. */
  defaultValueSource: string;
}

const DESCRIPTORS: Record<DecisionPointId, Omit<DecisionPointDescriptor, "id">> = {
  "proposal-selection": {
    description: "Which proposals are picked out of the queue per cycle",
    valueDomain: "numeric parameter (int >= 1): maxPerCycle",
    defaultChoice: () => ({ decisionPoint: "proposal-selection", maxPerCycle: 3 }),
    defaultValueSource: "src/rsi_loop.ts:145 (maxProposals: 3); src/proposer.ts:104 (maxN = 3)",
  },
  "scoring-weights": {
    description: "How the proposal score is weighted across dimensions",
    valueDomain: "mixed: effort/risk maps (discrete values) + regressionPenalty (numeric)",
    defaultChoice: () => ({
      decisionPoint: "scoring-weights",
      effort: { tune: 0.9, add: 0.6, remove: 0.5, replace: 0.3, disable: 0.7 },
      risk: { low: 0.9, medium: 0.5, high: 0.2 },
      regressionPenalty: 0.5,
    }),
    defaultValueSource: "src/proposal-scorer.ts:17 (EFFORT_MAP); :25 (RISK_MAP); :36 (REGRESSION_PENALTY = 0.5)",
  },
  "verification-strength": {
    description: "How strong the verification gate is",
    valueDomain: "mixed: maxRiskAccepted (low|medium|high) + crossValidation (boolean)",
    defaultChoice: () => ({
      decisionPoint: "verification-strength",
      maxRiskAccepted: "medium",
      crossValidation: false,
    }),
    defaultValueSource:
      "src/verifier.ts:50 (maxRiskAccepted ?? \"medium\"); crossValidation=false — CrossProjectValidator is not wired into the verify path (pattern_library-only consumer)",
  },
  "rollback-threshold": {
    description: "How much metric degradation triggers the regression flag",
    valueDomain: "numeric parameter (0 < r <= 1): regressionThreshold",
    defaultChoice: () => ({ decisionPoint: "rollback-threshold", regressionThreshold: 0.05 }),
    defaultValueSource: "src/evolution/auto_rollback.ts:59 (regressionThreshold ?? 0.05)",
  },
  "batch-parallelism": {
    description: "How much of the batch runs concurrently per decision round",
    valueDomain: "numeric parameter (int >= 1): concurrentBatches",
    defaultChoice: () => ({ decisionPoint: "batch-parallelism", concurrentBatches: 1 }),
    defaultValueSource:
      "sequential execution only — src/rsi_loop.ts:229/:304/:323 for-loops; no concurrency primitive in src/",
  },
};

export const DECISION_POINTS: readonly DecisionPointDescriptor[] = DECISION_POINT_ID_LIST.map(
  (id) => ({ id, ...DESCRIPTORS[id] }),
);

export function getDecisionPoint(id: DecisionPointId): DecisionPointDescriptor {
  const found = DECISION_POINTS.find((p) => p.id === id);
  if (!found) throw new Error(`unknown decision point: ${id}`);
  return found;
}
