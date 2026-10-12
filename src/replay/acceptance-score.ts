/**
 * claw-rsi v6.5.0 — acceptance-side S′ source (ruling R4).
 *
 * S′/ΔS true source = POST-application effect measurements (the E1/E2 face),
 * never a pre-selection prediction. The noise floor is RRSI §3.3's
 * stability-aware ACCEPTANCE test — "did the measured gain clear the noise
 * band?" — so the gate is judged on the acceptance side. The pre-selection
 * floor gate therefore stays degraded (prediction is not measurement — same
 * shape as E3 ruling R7); this module wires the seam only when an effect is
 * available. It does NOT wire ProposalScorer.
 *
 * The δ that the gate compares against comes from the calibration ledger (δ
 * source) — a separate gap from S′ (ruling R5): δ wakes via the ledger, S′ wakes
 * via the measured effect.
 *
 * design: docs/design/baseline-harness-design.md
 * rulings: inbox/inbox-design-review/friday-designreview-baselineharness-20261013.md
 */

import { SCORE_DELTA_PRIMARY_KEYS } from "../interop/cycle-evidence.js";
import { noiseFloorGate } from "../evolution/selection_gates.js";
import type { GateResult } from "../evolution/types.js";
import type { HistoryRecord } from "../history-store.js";
import type { CostCaliber } from "./evaluator.js";
import { resolveCalibrationDelta } from "./calibration-ledger.js";

export interface AppliedScore {
  /** Candidate-level S′ = mean of the primary-key effect deltas over the applied records. */
  sPrime: number;
  /** ΔS = S′ − S★ (S★ = SELECTION_S_STAR = 0). */
  deltaS: number;
  /** Number of primary-key delta values aggregated. */
  samples: number;
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Aggregate S′/ΔS from post-application effect deltas (ruling R4). A record with
 * no `effect.delta` contributes nothing (no fabrication); no measurable delta at
 * all ⇒ null (no source ⇒ the gate degrades).
 */
export function aggregateAppliedScore(records: readonly HistoryRecord[]): AppliedScore | null {
  let sum = 0;
  let count = 0;
  for (const record of records) {
    const delta = record.effect?.delta;
    if (delta == null) continue;
    for (const key of SCORE_DELTA_PRIMARY_KEYS) {
      const value = delta[key];
      if (typeof value === "number" && Number.isFinite(value)) {
        sum += value;
        count += 1;
      }
    }
  }
  if (count === 0) return null;
  const sPrime = round6(sum / count);
  return { sPrime, deltaS: sPrime, samples: count };
}

export interface AcceptanceNoiseFloorInput {
  /** Post-application history records for the candidate's component (effect face). */
  records: readonly HistoryRecord[];
  /** Cost caliber of the current cohort — selects the matching ledger record (never mixed). */
  costCaliber: CostCaliber;
  workspace?: string;
}

/**
 * Wake-up matrix (design §3): S′ wakes from the measured effect, δ from the
 * ledger.
 *   ① no S′ ⇒ UNSOURCED (degraded, fail-open);
 *   ② S′ + DESIGN δ ⇒ UNCALIBRATED (degraded);
 *   ②′ S′ + resample-model δ ⇒ RESAMPLE-MODEL (degraded — synthetic ≠ observed);
 *   ③ S′ + observed δ ⇒ judged (`degraded:false` — the only true wake-up).
 */
export function evaluateAcceptanceNoiseFloor(input: AcceptanceNoiseFloorInput): GateResult {
  const score = aggregateAppliedScore(input.records);
  if (score === null) return noiseFloorGate(null); // ① no source

  const calibration = resolveCalibrationDelta(input.costCaliber, input.workspace);
  if (calibration === null) return noiseFloorGate(score.sPrime); // ② DESIGN fallback

  return noiseFloorGate(
    score.sPrime,
    calibration.source === "observed",
    calibration.delta,
    calibration.source,
  );
}
