/**
 * S2 spike — minimal schema draft: Life-Harness four-layer failure taxonomy as
 * an additive extension of the P3 `MinedPattern` card.
 *
 * SPIKE ARTIFACT — do not merge. Compile-checked against the current src types:
 *   npx tsc --noEmit --strict --target ES2022 --module NodeNext \
 *     --moduleResolution NodeNext --skipLibCheck spike/s2-experience-persistence/schema.ts
 */

import type { MinedPattern } from "../../src/evolution/types.js";

/** Life-Harness failure layers (earliest dominant bottleneck). */
export type FailureLayer = "contract" | "skill" | "action" | "trajectory";

/** When the remediation for a layer takes effect (paper §1.3). */
export type ActivationTiming =
  | "pre-interaction"
  | "task-conditioning"
  | "pre-execution"
  | "post-feedback";

export const LAYER_ACTIVATION: Record<FailureLayer, ActivationTiming> = {
  contract: "pre-interaction",
  skill: "task-conditioning",
  action: "pre-execution",
  trajectory: "post-feedback",
};

/**
 * backlog-E provenance: the run(s) a card was derived from. This is PROVENANCE,
 * never validation evidence — it must not promote a card.
 */
export interface OriginRunRef {
  runId: string;
  /** Ledger locator, e.g. `.devclaw/rsi-measure-runs.json#<runId>`. */
  ledgerRef: string;
  capturedAt: number;
}

/**
 * Proposed production shape: add the four layer names to `MinedPatternType`
 * and the fields below to `MinedPattern` (all optional in production so legacy
 * cards are unchanged).
 *
 * Split that the current P3 code does NOT make:
 *   originRuns          — provenance; never promotes.
 *   supportingEvidence  — validation evidence; the ONLY promotion input.
 */
export interface ExperienceCard extends Omit<MinedPattern, "type" | "verification"> {
  /** Four layer types are added to the production `MinedPatternType` union. */
  type: MinedPattern["type"] | FailureLayer;
  failureLayer: FailureLayer;
  activationTiming: ActivationTiming;
  originRuns: OriginRunRef[];
  /** Derived from `supportingEvidence` (originRuns do not count). */
  verification: "unverified" | "verified";
  /** References produced by a later verification run. */
  verificationEvidence?: string[];
  lastValidatedAt?: number;
}

/** The four type names proposed for the production `MinedPatternType` union. */
export const EXPERIENCE_CARD_TYPES: readonly FailureLayer[] = [
  "contract",
  "skill",
  "action",
  "trajectory",
];
