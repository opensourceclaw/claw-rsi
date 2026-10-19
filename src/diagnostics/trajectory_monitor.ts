/**
 * claw-rsi S3 — deterministic trajectory regulation monitors (Life-Harness §1.3
 * layer 4). Pure read: signals come from an existing trace/ledger entry and
 * NEVER alter a measurement or go through the proposal gate.
 */

export type TrajectorySignalKind = "repeat" | "stagnation" | "budget";

export interface TrajectorySignal {
  kind: TrajectorySignalKind;
  runId: string;
  detail: string;
  observedAt: number;
}

export interface TrajectoryMonitorInput {
  runId: string;
  /** Absent ⇒ no stdout lines (error-only trace). */
  stdout?: ReadonlyArray<string>;
  errors?: ReadonlyArray<{ error: string; context: string }>;
  /** Step budget when the source knows it; absent ⇒ no budget comparison. */
  budget?: number;
  observedAt?: number;
}

const REPEAT_THRESHOLD = 3;

export function monitorTrajectory(input: TrajectoryMonitorInput): TrajectorySignal[] {
  const observedAt = input.observedAt ?? Date.now();
  const signals: TrajectorySignal[] = [];
  const lines = (input.stdout ?? []).map((line) => line.trim()).filter((line) => line.length > 0);
  const errorText = (input.errors ?? []).map((entry) => entry.error);
  const haystack = [...lines, ...errorText];

  // Repeat: the same non-empty line appears at least REPEAT_THRESHOLD times.
  const counts = new Map<string, number>();
  for (const line of lines) counts.set(line, (counts.get(line) ?? 0) + 1);
  for (const [line, count] of counts) {
    if (count >= REPEAT_THRESHOLD) {
      signals.push({
        kind: "repeat",
        runId: input.runId,
        detail: `line repeated ${count}x: ${line.slice(0, 120)}`,
        observedAt,
      });
      break;
    }
  }

  // Stagnation: explicit no-progress markers in the trace.
  const stagnant = haystack.find((entry) => /no progress|stagnat/i.test(entry));
  if (stagnant !== undefined) {
    signals.push({
      kind: "stagnation",
      runId: input.runId,
      detail: `no-progress marker: ${stagnant.slice(0, 120)}`,
      observedAt,
    });
  }

  // Budget: explicit exhaustion text, or a parsed steps count at/over budget.
  const exhausted = haystack.find((entry) => /budget exhausted/i.test(entry));
  let steps: number | null = null;
  for (const entry of haystack) {
    const match = /\bsteps=(\d+)/i.exec(entry);
    if (match !== null) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed)) steps = Math.max(steps ?? 0, parsed);
    }
  }
  if (exhausted !== undefined) {
    signals.push({
      kind: "budget",
      runId: input.runId,
      detail: `budget exhausted: ${exhausted.slice(0, 120)}`,
      observedAt,
    });
  } else if (input.budget !== undefined && steps !== null && steps >= input.budget) {
    signals.push({
      kind: "budget",
      runId: input.runId,
      detail: `steps ${steps} >= budget ${input.budget}`,
      observedAt,
    });
  }

  return signals;
}
