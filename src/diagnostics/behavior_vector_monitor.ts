/**
 * claw-rsi S3/阶段一 — devclaw behavior-vector monitor.
 *
 * Consumes devclaw's runtime feed (`.devclaw/rsi-behavior-vectors.jsonl`) and
 * compares each run against a baseline built from earlier runs. Drift alerts are
 * ALERT-ONLY: nothing is blocked, no pipeline behavior changes.
 *
 * Gate semantics reuse v6.10.0:
 *  - stability: a change inside the baseline noise band is suppressed
 *    (S3 cold-start when the band is unknown — never fabricated);
 *  - cost: a duration increase must fit `ΔCost <= β0 + β1·max(ΔS,0)`;
 *    out-of-envelope cost regressions alert (RRSI cost gate);
 *  - leakage: the evidence vector is screened for task/session-specific
 *    content; a flagged signal is still surfaced, with the flag attached.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { detectBehaviorDrift } from "./behavior_drift.js";
import { estimateNoiseBand, median } from "../sandbox/stability.js";
import { RrsiCostGate } from "../environment/cost-gate.js";
import { COST_BETA0, COST_BETA1 } from "../evolution/selection_gates.js";
import { screenForTaskSpecificContent } from "../evolution/leakage_critic.js";

export const BEHAVIOR_VECTOR_SCHEMA_VERSION = 1;
export const BEHAVIOR_VECTOR_DEFAULT_MIN_SAMPLES = 3;
export const BEHAVIOR_ALERTS_RELPATH = path.join(".devclaw", "rsi-drift-alerts.jsonl");

export interface BehaviorVector {
  schemaVersion: number;
  runId: string;
  pipelineId: string;
  capturedAt: number;
  totalDurationMs: number | null;
  stageDurations: Record<string, number>;
  errorCount: number;
  errorSignatures: Record<string, number>;
  filesTouched: string[];
  actorSequence: string[];
  success: boolean;
  source: "trajectory" | "state-only";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVector(value: unknown): value is BehaviorVector {
  return (
    isRecord(value) &&
    typeof value.runId === "string" &&
    typeof value.pipelineId === "string" &&
    typeof value.capturedAt === "number" &&
    (value.totalDurationMs === null || typeof value.totalDurationMs === "number") &&
    isRecord(value.stageDurations) &&
    typeof value.errorCount === "number" &&
    isRecord(value.errorSignatures) &&
    Array.isArray(value.filesTouched) &&
    Array.isArray(value.actorSequence) &&
    typeof value.success === "boolean"
  );
}

/** Tolerant JSONL read; malformed lines are skipped (no fabrication). */
export function loadBehaviorVectors(file: string): BehaviorVector[] {
  try {
    if (!fs.existsSync(file)) return [];
    const vectors: BehaviorVector[] = [];
    for (const line of fs.readFileSync(file, "utf-8").split("\n")) {
      const trimmed = line.trim();
      if (trimmed.length === 0) continue;
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (isVector(parsed)) vectors.push(parsed);
      } catch {
        // skip malformed line
      }
    }
    return vectors;
  } catch {
    return [];
  }
}

export interface BehaviorBaselineOptions {
  minSamples?: number;
}

export interface BehaviorBaseline {
  samples: number;
  minSamples: number;
  status: "ready" | "insufficient-data";
  medianDurationMs: number | null;
  durationBandMs: number | null;
  /** Observed duration envelope; a value already seen is not a drift. */
  durationMinMs: number | null;
  durationMaxMs: number | null;
  errorRate: number | null;
  successRate: number | null;
  signatures: string[];
  actors: string[];
  files: string[];
  pipelines: string[];
}

function mean(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

export function buildBehaviorBaseline(
  vectors: ReadonlyArray<BehaviorVector>,
  opts: BehaviorBaselineOptions = {},
): BehaviorBaseline {
  const minSamples = opts.minSamples ?? BEHAVIOR_VECTOR_DEFAULT_MIN_SAMPLES;
  const durations = vectors
    .map((vector) => vector.totalDurationMs)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const signatures = new Set<string>();
  const actors = new Set<string>();
  const files = new Set<string>();
  const pipelines = new Set<string>();
  for (const vector of vectors) {
    for (const key of Object.keys(vector.errorSignatures)) signatures.add(key);
    for (const actor of vector.actorSequence) actors.add(actor);
    for (const file of vector.filesTouched) files.add(file);
    pipelines.add(vector.pipelineId);
  }
  return {
    samples: vectors.length,
    minSamples,
    status: vectors.length >= minSamples ? "ready" : "insufficient-data",
    medianDurationMs: median(durations),
    durationBandMs: estimateNoiseBand(durations),
    durationMinMs: durations.length === 0 ? null : Math.min(...durations),
    durationMaxMs: durations.length === 0 ? null : Math.max(...durations),
    errorRate: mean(vectors.map((vector) => vector.errorCount)),
    successRate: mean(vectors.map((vector) => (vector.success ? 1 : 0))),
    signatures: [...signatures].sort(),
    actors: [...actors].sort(),
    files: [...files].sort(),
    pipelines: [...pipelines].sort(),
  };
}

export interface GateEvidence {
  stability: { status: "pass" | "suppressed" | "cold-start"; deltaObserved: number | null; detail: string };
  cost: { admitted: boolean; reason: string; detail: string };
  leakage: { status: "clear" | "flagged"; matches: string[] };
}

export type BehaviorAlertKind =
  | "duration-shift"
  | "error-signature-change"
  | "actor-sequence-change"
  | "files-surface-change"
  | "success-pattern-change";

export interface BehaviorAlert {
  schemaVersion: 1;
  at: string;
  runId: string;
  pipelineId: string;
  kind: BehaviorAlertKind;
  severity: "alert";
  gates: GateEvidence;
  evidence: {
    baseline: {
      samples: number;
      medianDurationMs: number | null;
      durationBandMs: number | null;
      successRate: number | null;
      signatures: string[];
      actors: string[];
    };
    observed: {
      totalDurationMs: number | null;
      errorCount: number;
      signatures: string[];
      actors: string[];
      files: string[];
      success: boolean;
    };
    vector: BehaviorVector;
  };
  reason: string;
}

export interface MonitorOptions {
  minSamples?: number;
  now?: () => Date;
}

export interface MonitorReport {
  status: "ready" | "insufficient-data";
  baseline: BehaviorBaseline;
  observed: number;
  alerts: BehaviorAlert[];
  suppressed: number;
}

function jaccard(a: ReadonlyArray<string>, b: ReadonlyArray<string>): number {
  const sa = new Set(a);
  const sb = new Set(b);
  if (sa.size === 0 && sb.size === 0) return 1;
  let intersection = 0;
  for (const value of sa) if (sb.has(value)) intersection++;
  const union = sa.size + sb.size - intersection;
  return union === 0 ? 1 : intersection / union;
}

function leakageOf(vector: BehaviorVector): GateEvidence["leakage"] {
  const screen = screenForTaskSpecificContent(JSON.stringify(vector));
  return screen.status === "flagged"
    ? { status: "flagged", matches: screen.matches }
    : { status: "clear", matches: [] };
}

const costGate = new RrsiCostGate();

function costEvidence(deltaS: number, deltaCost: number): GateEvidence["cost"] {
  const decision = costGate.evaluate({ deltaS, deltaCost, beta0: COST_BETA0, beta1: COST_BETA1 });
  return {
    admitted: decision.admitted,
    reason: decision.reason,
    detail: decision.admitted
      ? `ΔCost ${deltaCost} within envelope`
      : `ΔCost ${deltaCost} exceeds allowance (excess ${decision.excess})`,
  };
}

export function monitorBehaviorVectors(
  baselineVectors: ReadonlyArray<BehaviorVector>,
  observedVectors: ReadonlyArray<BehaviorVector>,
  opts: MonitorOptions = {},
): MonitorReport {
  const baseline = buildBehaviorBaseline(baselineVectors, {
    ...(opts.minSamples !== undefined ? { minSamples: opts.minSamples } : {}),
  });
  if (baseline.status !== "ready") {
    return { status: "insufficient-data", baseline, observed: observedVectors.length, alerts: [], suppressed: 0 };
  }

  const at = (opts.now?.() ?? new Date()).toISOString();
  const alerts: BehaviorAlert[] = [];
  let suppressed = 0;

  for (const vector of observedVectors) {
    const leakage = leakageOf(vector);
    const baselineEvidence = {
      samples: baseline.samples,
      medianDurationMs: baseline.medianDurationMs,
      durationBandMs: baseline.durationBandMs,
      successRate: baseline.successRate,
      signatures: baseline.signatures,
      actors: baseline.actors,
    };
    const observedEvidence = {
      totalDurationMs: vector.totalDurationMs,
      errorCount: vector.errorCount,
      signatures: Object.keys(vector.errorSignatures).sort(),
      actors: vector.actorSequence,
      files: vector.filesTouched,
      success: vector.success,
    };
    const emit = (kind: BehaviorAlertKind, gates: GateEvidence, reason: string): void => {
      alerts.push({
        schemaVersion: 1,
        at,
        runId: vector.runId,
        pipelineId: vector.pipelineId,
        kind,
        severity: "alert",
        gates,
        evidence: { baseline: baselineEvidence, observed: observedEvidence, vector },
        reason,
      });
    };

    // 1) duration shift — inside the baseline band is suppressed; an
    // out-of-envelope cost increase alerts.
    if (
      vector.totalDurationMs !== null &&
      baseline.medianDurationMs !== null &&
      baseline.durationBandMs !== null
    ) {
      const delta = vector.totalDurationMs - baseline.medianDurationMs;
      const band = baseline.durationBandMs;
      const insideEnvelope =
        baseline.durationMinMs !== null &&
        baseline.durationMaxMs !== null &&
        vector.totalDurationMs >= baseline.durationMinMs &&
        vector.totalDurationMs <= baseline.durationMaxMs;
      if (Math.abs(delta) <= band || insideEnvelope) {
        suppressed++;
      } else {
        const deltaCost =
          baseline.medianDurationMs > 0 ? delta / baseline.medianDurationMs : 0;
        const deltaS = (vector.success ? 1 : 0) - (baseline.successRate ?? 0);
        const cost = costEvidence(deltaS, deltaCost);
        if (delta > 0 && !cost.admitted) {
          emit(
            "duration-shift",
            {
              stability: { status: "pass", deltaObserved: band, detail: `|Δ| ${Math.abs(delta)} > band ${band}` },
              cost,
              leakage,
            },
            `duration ${vector.totalDurationMs}ms vs baseline ${baseline.medianDurationMs}ms exceeds cost envelope`,
          );
        } else if (delta > 0) {
          suppressed++;
        }
      }
    }

    // 2) a new failure signature is a structural change.
    const newSignatures = Object.keys(vector.errorSignatures).filter(
      (signature) => !baseline.signatures.includes(signature),
    );
    if (newSignatures.length > 0) {
      const deltaS = (vector.success ? 1 : 0) - (baseline.successRate ?? 0);
      emit(
        "error-signature-change",
        {
          stability: {
            status: "pass",
            deltaObserved: null,
            detail: "new failure signature (structural, not a noise-band delta)",
          },
          cost: costEvidence(deltaS, 0),
          leakage,
        },
        `new error signature(s): ${newSignatures.join(", ")}`,
      );
    }

    // 3) a new actor outside the baseline actor set.
    const newActors = vector.actorSequence.filter((actor) => !baseline.actors.includes(actor));
    if (newActors.length > 0) {
      emit(
        "actor-sequence-change",
        {
          stability: { status: "pass", deltaObserved: null, detail: "new actor (structural)" },
          cost: costEvidence(0, 0),
          leakage,
        },
        `new actor(s): ${newActors.join(", ")}`,
      );
    }

    // 4) file-surface change (Jaccard < 0.3 when both sides have files).
    if (vector.filesTouched.length > 0 && baseline.files.length > 0) {
      const similarity = jaccard(vector.filesTouched, baseline.files);
      if (similarity < 0.3) {
        emit(
          "files-surface-change",
          {
            stability: { status: "pass", deltaObserved: null, detail: `Jaccard ${similarity.toFixed(3)} < 0.3` },
            cost: costEvidence(0, 0),
            leakage,
          },
          `file surface differs from baseline (Jaccard ${similarity.toFixed(3)})`,
        );
      }
    }
  }

  // 5) success-pattern drift via the S3 detector (regime = pipelineId).
  const outcomes = [...baselineVectors, ...observedVectors].map((vector) => ({
    taskId: vector.runId,
    regime: vector.pipelineId,
    success: vector.success,
    pattern: vector.actorSequence.join(">"),
    at: vector.capturedAt,
  }));
  for (const signal of detectBehaviorDrift(outcomes)) {
    const vector = observedVectors.find((entry) => entry.pipelineId === signal.regime);
    if (vector === undefined) continue;
    const leakage = leakageOf(vector);
    alerts.push({
      schemaVersion: 1,
      at,
      runId: vector.runId,
      pipelineId: vector.pipelineId,
      kind: "success-pattern-change",
      severity: "alert",
      gates: {
        stability: { status: "pass", deltaObserved: null, detail: "S3 behavior drift signal" },
        cost: costEvidence(signal.successRateDelta, 0),
        leakage,
      },
      evidence: {
        baseline: {
          samples: baseline.samples,
          medianDurationMs: baseline.medianDurationMs,
          durationBandMs: baseline.durationBandMs,
          successRate: baseline.successRate,
          signatures: baseline.signatures,
          actors: baseline.actors,
        },
        observed: {
          totalDurationMs: vector.totalDurationMs,
          errorCount: vector.errorCount,
          signatures: Object.keys(vector.errorSignatures).sort(),
          actors: vector.actorSequence,
          files: vector.filesTouched,
          success: vector.success,
        },
        vector,
      },
      reason: signal.reason,
    });
  }

  return { status: "ready", baseline, observed: observedVectors.length, alerts, suppressed };
}

/** Append alerts (best-effort, never throws). */
export function appendAlerts(
  alerts: ReadonlyArray<BehaviorAlert>,
  file: string,
): { ok: boolean; path: string; error?: string } {
  if (alerts.length === 0) return { ok: true, path: file };
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, alerts.map((alert) => JSON.stringify(alert)).join("\n") + "\n", "utf-8");
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, path: file, error: err instanceof Error ? err.message : String(err) };
  }
}
