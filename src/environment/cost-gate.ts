/**
 * claw-rsi S3 — RRSI cost-ratio gate calibration (default DISABLED).
 *
 *   ΔCost <= β0 + β1 · max(ΔS, 0)
 *
 * Evaluation is pure; beta calibration is a conservative envelope over measured
 * pairs. The default admission path still uses DISABLED_COST_GATE — enabling a
 * calibrated gate requires separate approval.
 */

import type { CostGate, CostGateDecision, CostGateInput } from "./types.js";

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export class RrsiCostGate implements CostGate {
  evaluate(input: CostGateInput): CostGateDecision {
    const allowance = input.beta0 + input.beta1 * Math.max(input.deltaS, 0);
    if (input.deltaCost <= allowance) {
      return { admitted: true, reason: "within-envelope" };
    }
    return {
      admitted: false,
      reason: "cost-exceeds",
      excess: round6(input.deltaCost - allowance),
    };
  }
}

export interface CostCalibrationSample {
  deltaS: number;
  deltaCost: number;
}

export interface CostBetaCalibration {
  beta0: number;
  beta1: number;
  samples: number;
}

/**
 * Conservative envelope: β0 = max cost at no gain (ΔS <= 0); β1 = max
 * (ΔCost − β0)/ΔS over positive-gain samples. No samples ⇒ null (no fabrication).
 */
export function calibrateCostBeta(
  samples: ReadonlyArray<CostCalibrationSample>,
): CostBetaCalibration | null {
  const finite = samples.filter(
    (sample) => Number.isFinite(sample.deltaS) && Number.isFinite(sample.deltaCost),
  );
  if (finite.length === 0) return null;

  const flat = finite.filter((sample) => sample.deltaS <= 0).map((sample) => sample.deltaCost);
  const beta0 = flat.length > 0 ? Math.max(0, ...flat) : 0;
  const gains = finite.filter((sample) => sample.deltaS > 0);
  const beta1 =
    gains.length > 0
      ? Math.max(0, ...gains.map((sample) => (sample.deltaCost - beta0) / sample.deltaS))
      : 0;

  return { beta0: round6(beta0), beta1: round6(beta1), samples: finite.length };
}
