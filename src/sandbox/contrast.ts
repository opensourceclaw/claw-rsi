/**
 * claw-rsi — Sandbox measure-loop: paired behavior contrast (probe-contrast P1).
 *
 * The measure loop already runs a candidate against an unchanged-config baseline
 * (`before`) and the applied candidate (`after`). P1 turns that pair into an
 * explicit, NAMED artifact: a reference side (the matched-config baseline) and a
 * candidate side, plus the per-dimension behavioral differences and the concrete
 * steps taken. This is a RECORD, not a score — it mirrors the AB_PREREGISTRATION
 * wording discipline (no directional claim from a bare number).
 *
 * The record is a new input face for the replay evaluator (AB precondition #1:
 * decision-context recording; #2: a paired source of comparable difference).
 */

import type { SandboxTargetModule } from "./payload.js";
import type { AdmissionResult } from "./admission.js";

/** One side of the pair: the named reference, or the candidate. */
export interface ContrastSide {
  /** Stable, human-readable name — e.g. `reference:matched-config@<sha>`. */
  name: string;
  /** The measure run id that produced this side. */
  runId: string;
  /** Worktree sha the side was measured at. */
  sha: string;
  /** Measured metric vector (verbatim from the runner). */
  metrics: Record<string, number>;
}

/** A behavioral difference on one metric dimension. */
export interface ContrastDifference {
  dimension: string;
  reference: number;
  candidate: number;
  delta: number;
  /** Which side is higher — descriptive only, never a verdict. */
  direction: "higher" | "lower" | "same";
}

export interface BehaviorContrast {
  contrastId: string;
  /** ISO timestamp. */
  at: string;
  proposalId: string;
  targetModule: SandboxTargetModule;
  /** The named, unchanged-config (matched) reference run. */
  reference: ContrastSide;
  /** The candidate run (payload applied). */
  candidate: ContrastSide;
  /** Per-dimension behavioral differences — a record, not a score. */
  differences: ContrastDifference[];
  /** The concrete steps that produced the pair. */
  steps: string[];
  provenance: string;
  /**
   * Admission judgment on the paired difference (plan A, Harness-RSI §4.2): a
   * Hoeffding negative upper bound with a fresh validation source. Additive
   * marking face — absent when no primary-metric pair exists. Never changes the
   * effect verdict.
   */
  admission?: AdmissionResult;
}

/** The steps that produce every pair, in order (kept explicit for replay). */
export const CONTRAST_STEPS: readonly string[] = [
  "cut worktree at base sha",
  "measure reference (matched config, no payload applied)",
  "apply candidate payload",
  "measure candidate",
  "compute per-dimension differences",
];

export interface BuildContrastInput {
  contrastId: string;
  at: string;
  proposalId: string;
  targetModule: SandboxTargetModule;
  /** The run id shared by the pair (the reference is the same run's baseline). */
  runId: string;
  baseSha: string;
  before: Record<string, number>;
  after: Record<string, number>;
  provenance: string;
  /** Admission judgment to attach (plan A). Absent ⇒ the record carries no admission face. */
  admission?: AdmissionResult;
}

/**
 * Build the paired contrast record. The reference is the unchanged-config
 * baseline (the loop's `before`); the candidate is the applied payload (the
 * loop's `after`). Differences are computed over the union of metric keys,
 * present on both sides only (a one-sided metric is not a comparable pair).
 */
export function buildBehaviorContrast(input: BuildContrastInput): BehaviorContrast {
  const dimensions = Array.from(new Set([...Object.keys(input.before), ...Object.keys(input.after)])).sort();
  const differences: ContrastDifference[] = [];
  for (const dimension of dimensions) {
    const reference = input.before[dimension];
    const candidate = input.after[dimension];
    if (typeof reference !== "number" || typeof candidate !== "number") continue;
    const delta = candidate - reference;
    differences.push({
      dimension,
      reference,
      candidate,
      delta,
      direction: delta > 0 ? "higher" : delta < 0 ? "lower" : "same",
    });
  }
  return {
    contrastId: input.contrastId,
    at: input.at,
    proposalId: input.proposalId,
    targetModule: input.targetModule,
    reference: {
      name: `reference:matched-config@${input.baseSha}`,
      runId: input.runId,
      sha: input.baseSha,
      metrics: { ...input.before },
    },
    candidate: {
      name: `candidate:${input.proposalId}@${input.runId}`,
      runId: input.runId,
      sha: input.baseSha,
      metrics: { ...input.after },
    },
    differences,
    steps: [...CONTRAST_STEPS],
    provenance: input.provenance,
    ...(input.admission !== undefined ? { admission: input.admission } : {}),
  };
}
