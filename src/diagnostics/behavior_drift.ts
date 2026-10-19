/**
 * claw-rsi S3 — behavioral distribution drift (2509.11367 idea, conservative).
 *
 * Groups task-run outcomes by regime and compares two consecutive windows of the
 * same size. A signal fires when the success rate shifts at/above the threshold
 * OR the dominant success pattern changes. Pure, deterministic, and read-only:
 * it never writes the ledger or changes a verdict.
 */

export interface TaskRunOutcome {
  taskId: string;
  /** Regime id; null results are grouped as "unregimed". */
  regime: string | null;
  success: boolean;
  /** Coarse success/failure pattern label (e.g. tool path or strategy). */
  pattern: string;
  at: number;
}

export interface WindowStats {
  samples: number;
  successRate: number;
  /** Mode of successful patterns; null when the window has no successes. */
  dominantPattern: string | null;
}

export interface BehaviorDriftSignal {
  kind: "behavior-drift";
  regime: string;
  windowSize: number;
  before: WindowStats;
  after: WindowStats;
  successRateDelta: number;
  reason: string;
}

export interface BehaviorDriftOptions {
  windowSize?: number;
  /** Absolute success-rate change that counts as drift (default 0.3). */
  successRateThreshold?: number;
}

export const BEHAVIOR_DRIFT_WINDOW_DEFAULT = 3;
export const BEHAVIOR_DRIFT_THRESHOLD_DEFAULT = 0.3;

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function dominantPattern(outcomes: ReadonlyArray<TaskRunOutcome>): string | null {
  const successes = outcomes.filter((outcome) => outcome.success);
  if (successes.length === 0) return null;
  const counts = new Map<string, number>();
  for (const outcome of successes) {
    counts.set(outcome.pattern, (counts.get(outcome.pattern) ?? 0) + 1);
  }
  return [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )[0][0];
}

function statsOf(outcomes: ReadonlyArray<TaskRunOutcome>): WindowStats {
  const successes = outcomes.filter((outcome) => outcome.success).length;
  return {
    samples: outcomes.length,
    successRate: outcomes.length === 0 ? 0 : round6(successes / outcomes.length),
    dominantPattern: dominantPattern(outcomes),
  };
}

export function detectBehaviorDrift(
  outcomes: ReadonlyArray<TaskRunOutcome>,
  opts: BehaviorDriftOptions = {},
): BehaviorDriftSignal[] {
  const windowSize = opts.windowSize ?? BEHAVIOR_DRIFT_WINDOW_DEFAULT;
  const threshold = opts.successRateThreshold ?? BEHAVIOR_DRIFT_THRESHOLD_DEFAULT;
  if (!Number.isInteger(windowSize) || windowSize < 1) {
    throw new RangeError(`windowSize must be a positive integer; got ${windowSize}`);
  }
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new RangeError(`successRateThreshold must be within [0,1]; got ${threshold}`);
  }

  const byRegime = new Map<string, TaskRunOutcome[]>();
  for (const outcome of outcomes) {
    const key = outcome.regime ?? "unregimed";
    const list = byRegime.get(key) ?? [];
    list.push(outcome);
    byRegime.set(key, list);
  }

  const signals: BehaviorDriftSignal[] = [];
  for (const [regime, list] of byRegime) {
    if (list.length < windowSize * 2) continue;
    const sorted = [...list].sort((a, b) => a.at - b.at || a.taskId.localeCompare(b.taskId));
    const afterSlice = sorted.slice(-windowSize);
    const beforeSlice = sorted.slice(-windowSize * 2, -windowSize);
    const before = statsOf(beforeSlice);
    const after = statsOf(afterSlice);
    const delta = round6(after.successRate - before.successRate);
    const patternChanged =
      before.dominantPattern !== null &&
      after.dominantPattern !== null &&
      before.dominantPattern !== after.dominantPattern;

    if (Math.abs(delta) < threshold && !patternChanged) continue;
    signals.push({
      kind: "behavior-drift",
      regime,
      windowSize,
      before,
      after,
      successRateDelta: delta,
      reason: patternChanged
        ? `dominant success pattern changed: ${before.dominantPattern} -> ${after.dominantPattern}`
        : `success rate changed by ${delta} (threshold ${threshold})`,
    });
  }

  return signals.sort((a, b) => a.regime.localeCompare(b.regime));
}
