/**
 * claw-rsi S3 — stability floor (RRSI §1.2 E): δ_observed from repeated
 * measurements, and the admission inequality `ΔS >= −δ_observed`.
 *
 * Cold start is explicit: fewer than two repeats cannot estimate a noise band,
 * and no δ is fabricated. Aggregation uses the median across repeats.
 */

export const STABILITY_QUANTILE_DEFAULT = 0.95;

export type StabilityStatus = "admitted" | "rejected" | "cold-start";

export interface StabilityVerdict {
  status: StabilityStatus;
  deltaS: number;
  /** null = fewer than two samples (cold start; never fabricated). */
  deltaObserved: number | null;
  reason: string;
}

function quantile(sorted: ReadonlyArray<number>, p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Observed noise band = half the (1−p, p) quantile range over the repeat
 * samples. Fewer than two finite samples ⇒ null (cold start).
 */
export function estimateNoiseBand(
  samples: ReadonlyArray<number>,
  quantileP: number = STABILITY_QUANTILE_DEFAULT,
): number | null {
  if (!Number.isFinite(quantileP) || quantileP <= 0.5 || quantileP > 1) {
    throw new RangeError(`quantileP must be within (0.5,1]; got ${quantileP}`);
  }
  const finite = samples.filter((value) => Number.isFinite(value));
  if (finite.length < 2) return null;
  const sorted = [...finite].sort((a, b) => a - b);
  return round6((quantile(sorted, quantileP) - quantile(sorted, 1 - quantileP)) / 2);
}

export function median(values: ReadonlyArray<number>): number | null {
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) return null;
  const sorted = [...finite].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? round6((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

/**
 * Aggregate repeated metric vectors by median per key. Keys absent from some
 * repeats use the values that exist; no key is invented.
 */
export function aggregateRepeatMetrics(
  samples: ReadonlyArray<Readonly<Record<string, number>>>,
): Record<string, number> | null {
  if (samples.length === 0) return null;
  const keys = new Set<string>();
  for (const sample of samples) {
    for (const key of Object.keys(sample)) keys.add(key);
  }
  const out: Record<string, number> = {};
  for (const key of [...keys].sort()) {
    const values = samples
      .map((sample) => sample[key])
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    const med = median(values);
    if (med !== null) out[key] = med;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Admission inequality: `ΔS >= −δ_observed`. */
export function evaluateStabilityFloor(
  deltaS: number,
  deltaObserved: number | null,
): StabilityVerdict {
  if (!Number.isFinite(deltaS)) {
    throw new RangeError(`deltaS must be finite; got ${deltaS}`);
  }
  if (deltaObserved === null) {
    return {
      status: "cold-start",
      deltaS,
      deltaObserved: null,
      reason: "fewer than two repeats — δ_observed unknown (cold start, no fabricated band)",
    };
  }
  if (!Number.isFinite(deltaObserved) || deltaObserved < 0) {
    throw new RangeError(`deltaObserved must be a finite non-negative number; got ${deltaObserved}`);
  }
  const floor = -deltaObserved;
  return deltaS >= floor
    ? {
        status: "admitted",
        deltaS,
        deltaObserved,
        reason: `ΔS ${deltaS} >= −δ_observed ${floor}`,
      }
    : {
        status: "rejected",
        deltaS,
        deltaObserved,
        reason: `ΔS ${deltaS} < −δ_observed ${floor}`,
      };
}
