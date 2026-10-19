/**
 * claw-rsi v6.6.0 — Sandbox measure-loop: orchestration (design §3/§5/§6).
 *
 * Per candidate, in order: create worktree → measure BASE → apply payload →
 * measure AFTER → compute delta + label → record. The worktree is torn down in a
 * `finally` (design §4.3). All candidates run SERIALLY (§4.3).
 *
 * Labelling is fail-closed and lives HERE, not in EffectTracker (ruling R5):
 *  1. regression guard  — `after.failed > before.failed` ⇒ `regressed` (ALWAYS first;
 *     a positive `failed` delta would otherwise be mis-read as an improvement);
 *  2. improvement       — test-class only, and only via a present, measurable
 *     `declaredMetric` (ruling R1 tightening: a missing/non-measurable metric ⇒ neutral);
 *  3. neutral           — everything else.
 *
 * Breaker (ruling R7): `consecutiveFailures ≥ limit` (or a cycle exceeding its
 * budget) trips the MEASURE LOOP ONLY — the RSI propose loop keeps running.
 * Recovery is manual (`reset()`), never automatic; the trip is written to the
 * run ledger as an alarm entry.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { HistoryStore } from "../history-store.js";
import type { HistoryRecord } from "../history-store.js";
import type { EffectRecord } from "../effect-tracker.js";
import { appendCalibrationRecord } from "../replay/calibration-ledger.js";
import type { CalibrationRecord } from "../replay/calibration-ledger.js";
import { CALIBRATION_MIN_SAMPLES } from "../replay/calibrator.js";
import {
  createWorktree,
  applyPayload,
  teardownWorktree,
  type WorktreeHandle,
} from "./apply-runner.js";
import {
  runMeasurement,
  defaultArtifactPaths,
  type MeasureResult,
} from "./measure-runner.js";
import { loadPayloadsFromDir, type CandidatePayload, type SandboxTargetModule } from "./payload.js";
import { buildBehaviorContrast } from "./contrast.js";
import {
  ADMISSION_CONFIG_DEFAULT,
  candidateConstructionSource,
  evaluateAdmission,
  freshValidationSource,
  pairedDelta,
  type AdmissionConfig,
} from "./admission.js";
import { appendMeasureRun, loadMeasureRuns, type MeasureRunEntry } from "./run-ledger.js";

export const MEASURE_MAX_CANDIDATES_DEFAULT = 3;
export const MEASURE_SINGLE_TIMEOUT_MS_DEFAULT = 60_000;
export const MEASURE_CONSECUTIVE_FAILURE_LIMIT_DEFAULT = 3;
/** probe-contrast P1: paired execution is gated to candidates at/above this score. */
export const MEASURE_MIN_SCORE_DEFAULT = 0;

/** Mirrors EffectTracker's EFFECT_THRESHOLD (5%) — the improvement gate. */
const EFFECT_THRESHOLD = 0.05;

export type MeasureEffect = "improved" | "neutral" | "regressed";

// ── Labelling (design §5.2, rulings R1/R5) ──────────────────────────────────

export interface LabelInput {
  targetModule: SandboxTargetModule;
  declaredMetric?: string;
  before: Record<string, number>;
  after: Record<string, number>;
}

/**
 * Fail-closed effect label. Regression (failed count rose) dominates; improvement
 * requires a test-class candidate with a present, measurable `declaredMetric`
 * whose relative gain exceeds EFFECT_THRESHOLD.
 */
export function labelMeasureEffect(input: LabelInput): MeasureEffect {
  const beforeFailed = input.before.failed ?? 0;
  const afterFailed = input.after.failed ?? 0;
  if (afterFailed > beforeFailed) return "regressed";

  if (input.targetModule !== "test") return "neutral";
  const key = input.declaredMetric;
  if (key === undefined || key.length === 0) return "neutral";
  const b = input.before[key];
  const a = input.after[key];
  if (typeof b !== "number" || typeof a !== "number") return "neutral";
  const base = Math.abs(b) || 1;
  return (a - b) / base > EFFECT_THRESHOLD ? "improved" : "neutral";
}

function computeDelta(
  before: Record<string, number>,
  after: Record<string, number>,
): Record<string, number> {
  const delta: Record<string, number> = {};
  for (const key of Object.keys(after)) {
    const b = before[key] ?? after[key];
    delta[key] = after[key] - b;
  }
  return delta;
}

function provenanceOf(runId: string, sha: string): string {
  return `sandbox-measured:${runId} worktree ${sha}, not merged`;
}

// ── δ_observed feed (design §5.5/§12, ruling R2) ────────────────────────────

/** Sandbox-native calibers fed to the calibration ledger. */
export const OBSERVED_CALIBERS: ReadonlyArray<{ scoreCaliber: string; key: string }> = [
  { scoreCaliber: "tests-passed", key: "testsPassed" },
  { scoreCaliber: "coverage-lines", key: "coverageLinesPct" },
];

/** Sample std (n-1) of the values; 0 for fewer than 2 samples. */
export function sampleStd(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function quantile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Observed spread = conservative max(std, (p95−p5)/2), mirroring the harness. */
export function observedSpread(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const band = (quantile(sorted, 0.95) - quantile(sorted, 0.05)) / 2;
  return Math.max(sampleStd(values), band);
}

export interface ObservedFeedResult {
  appended: CalibrationRecord[];
  /** Per-caliber sample counts observed in the run ledger. */
  calibers: Array<{ scoreCaliber: string; samples: number }>;
}

/**
 * Read the run ledger and, for each native caliber with ≥ `minSamples` measured
 * samples, append an `observed` calibration record. Below the floor nothing is
 * written (宁缺毋滥). Records carry their `scoreCaliber`; a caliber that does not
 * match the S′ primary-key domain is ledgered but never un-degrades a gate (R2).
 */
export function feedObservedCalibration(
  workspace: string = process.cwd(),
  opts: { minSamples?: number; now?: () => Date } = {},
): ObservedFeedResult {
  const minSamples = opts.minSamples ?? CALIBRATION_MIN_SAMPLES;
  const generatedAt = (opts.now ?? (() => new Date()))().toISOString();
  const entries = loadMeasureRuns(workspace).filter((e) => e.outcome === "measured" && e.delta !== null);

  const appended: CalibrationRecord[] = [];
  const calibers: Array<{ scoreCaliber: string; samples: number }> = [];
  for (const { scoreCaliber, key } of OBSERVED_CALIBERS) {
    const values = entries
      .map((e) => e.delta?.[key])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    calibers.push({ scoreCaliber, samples: values.length });
    if (values.length < minSamples) continue;
    const spread = observedSpread(values);
    const record: CalibrationRecord = {
      calibrationSource: "observed",
      scoreCaliber,
      n: values.length,
      blockLength: 0,
      seedSet: 0,
      window: { size: values.length },
      blockSpread: null,
      plainSpread: null,
      deltaCalib: Math.round(spread * 1e6) / 1e6,
      costCaliber: "rsi-native",
      generatedAt,
    };
    appendCalibrationRecord(record, workspace);
    appended.push(record);
  }
  return { appended, calibers };
}

// ── Loop ────────────────────────────────────────────────────────────────────

export interface MeasureLoopConfig {
  maxCandidatesPerCycle: number;
  singleTimeoutMs: number;
  consecutiveFailureLimit: number;
  /**
   * probe-contrast P1: only candidates whose payload `score` is at/above this
   * value are collected for paired execution. `0` (default) disables the gate —
   * a payload without a `score` is always collected.
   */
  minScore: number;
  /**
   * Plan A (Harness-RSI §4.2): admission-judgment budgets. δ/T/m default to the
   * conservative values in `ADMISSION_CONFIG_DEFAULT`; K defaults to
   * `maxCandidatesPerCycle`. The judgment is additive — it never changes the
   * effect label.
   */
  admission?: Partial<AdmissionConfig>;
}

export interface MeasureLoopOptions {
  workspace: string;
  repoRoot: string;
  baseSha: string;
  command: string;
  config?: Partial<MeasureLoopConfig>;
  historyStore?: HistoryStore;
  now?: () => Date;
  /** Directory holding external `*.json` candidate payloads (ruling R3). */
  payloadDir?: string;
  /** Monotonic sequence for run ids (tests inject a deterministic counter). */
  runIdSeq?: () => number;
  /** Injectable sandbox ops (tests stub git/measurement). */
  ops?: Partial<SandboxOps>;
}

interface SandboxOps {
  createWorktree: typeof createWorktree;
  applyPayload: typeof applyPayload;
  teardownWorktree: typeof teardownWorktree;
  runMeasurement: typeof runMeasurement;
}

export interface MeasureCycleOutcome {
  entries: MeasureRunEntry[];
  breakerTripped: boolean;
  stoppedByBudget: boolean;
}

export class SandboxMeasureLoop {
  private readonly config: MeasureLoopConfig;
  private readonly admission: AdmissionConfig;
  private readonly historyStore: HistoryStore;
  private readonly now: () => Date;
  private readonly runIdSeq: () => number;
  private readonly ops: SandboxOps;
  private consecutiveFailures = 0;
  private tripped = false;

  constructor(private readonly opts: MeasureLoopOptions) {
    this.config = {
      maxCandidatesPerCycle: opts.config?.maxCandidatesPerCycle ?? MEASURE_MAX_CANDIDATES_DEFAULT,
      singleTimeoutMs: opts.config?.singleTimeoutMs ?? MEASURE_SINGLE_TIMEOUT_MS_DEFAULT,
      consecutiveFailureLimit:
        opts.config?.consecutiveFailureLimit ?? MEASURE_CONSECUTIVE_FAILURE_LIMIT_DEFAULT,
      minScore: opts.config?.minScore ?? MEASURE_MIN_SCORE_DEFAULT,
    };
    this.admission = {
      ...ADMISSION_CONFIG_DEFAULT,
      candidatesPerCycle: this.config.maxCandidatesPerCycle,
      ...(opts.config?.admission ?? {}),
    };
    this.historyStore =
      opts.historyStore ?? new HistoryStore(path.join(opts.workspace, ".devclaw", "rsi-history.json"));
    this.now = opts.now ?? (() => new Date());
    const seq0 = 0;
    let counter = seq0;
    this.runIdSeq = opts.runIdSeq ?? (() => (counter += 1));
    this.ops = {
      createWorktree: opts.ops?.createWorktree ?? createWorktree,
      applyPayload: opts.ops?.applyPayload ?? applyPayload,
      teardownWorktree: opts.ops?.teardownWorktree ?? teardownWorktree,
      runMeasurement: opts.ops?.runMeasurement ?? runMeasurement,
    };
  }

  /** True once the breaker has tripped (measure loop halted; recovery is manual). */
  isTripped(): boolean {
    return this.tripped;
  }

  /**
   * Load valid payloads from the configured payload directory (defective ones are
   * skipped). probe-contrast P1: when `minScore > 0`, a payload carrying a `score`
   * below the gate is dropped (a payload without a `score` is never gated).
   */
  collectCandidates(): CandidatePayload[] {
    if (this.opts.payloadDir === undefined) return [];
    return loadPayloadsFromDir(this.opts.payloadDir)
      .filter((v): v is { ok: true; payload: CandidatePayload } => v.ok && v.payload !== undefined)
      .map((v) => v.payload)
      .filter((p) => this.config.minScore <= 0 || p.score === undefined || p.score >= this.config.minScore);
  }

  /** Manual recovery only (ruling R7) — never called automatically. */
  reset(): void {
    this.tripped = false;
    this.consecutiveFailures = 0;
  }

  /**
   * Run one measurement cycle over the candidates. Never throws: every failure is
   * recorded to the run ledger. A tripped breaker short-circuits with an alarm
   * entry (R7 — the propose loop is unaffected).
   */
  runCycle(candidates: readonly CandidatePayload[]): MeasureCycleOutcome {
    const entries: MeasureRunEntry[] = [];
    if (this.tripped) {
      const alarm = this.alarmEntry("measure loop breaker open (manual reset required)");
      appendMeasureRun(alarm, this.opts.workspace);
      entries.push(alarm);
      return { entries, breakerTripped: true, stoppedByBudget: false };
    }

    const budgetMs = this.config.maxCandidatesPerCycle * 2 * this.config.singleTimeoutMs;
    let spentMs = 0;
    let stoppedByBudget = false;

    const limit = Math.min(candidates.length, this.config.maxCandidatesPerCycle);
    for (let i = 0; i < limit; i++) {
      if (spentMs > budgetMs) {
        stoppedByBudget = true;
        break;
      }
      const entry = this.measureOne(candidates[i]);
      entries.push(entry);
      spentMs += entry.wallClockMs;
      appendMeasureRun(entry, this.opts.workspace);

      if (entry.outcome === "failed") {
        this.consecutiveFailures += 1;
        if (this.consecutiveFailures >= this.config.consecutiveFailureLimit) {
          this.tripped = true;
          const alarm = this.alarmEntry(
            `measure loop breaker tripped after ${this.consecutiveFailures} consecutive failures`,
          );
          appendMeasureRun(alarm, this.opts.workspace);
          entries.push(alarm);
          return { entries, breakerTripped: true, stoppedByBudget };
        }
      } else {
        this.consecutiveFailures = 0;
      }
    }
    return { entries, breakerTripped: this.tripped, stoppedByBudget };
  }

  private measureOne(payload: CandidatePayload): MeasureRunEntry {
    const started = this.now().getTime();
    const runId = `${started}-${this.runIdSeq()}`;
    const provenance = provenanceOf(runId, this.opts.baseSha);
    const base: Omit<MeasureRunEntry, "outcome" | "error" | "wallClockMs"> = {
      runId,
      at: this.now().toISOString(),
      proposalId: payload.proposalId,
      candidateRef: `${payload.authoredBy}:${payload.proposalId}`,
      targetModule: payload.targetModule,
      command: this.opts.command,
      worktreeSha: this.opts.baseSha,
      before: null,
      after: null,
      delta: null,
      effect: null,
      provenance,
    };

    let handle: WorktreeHandle | null = null;
    try {
      handle = this.ops.createWorktree({
        repoRoot: this.opts.repoRoot,
        runId,
        baseSha: this.opts.baseSha,
      });
      const paths = defaultArtifactPaths(handle.dir);
      const before = this.measureAt(handle, paths, "before");
      if (!before.ok || before.metrics === null) {
        return { ...base, command: before.effectiveCommand, outcome: "failed", error: before.error ?? "before measurement failed", wallClockMs: this.now().getTime() - started };
      }
      this.ops.applyPayload(handle, payload);
      const after = this.measureAt(handle, paths, "after");
      if (!after.ok || after.metrics === null) {
        return { ...base, command: after.effectiveCommand, before: before.metrics, outcome: "failed", error: after.error ?? "after measurement failed", wallClockMs: this.now().getTime() - started };
      }

      const delta = computeDelta(before.metrics, after.metrics);
      const effect = labelMeasureEffect({
        targetModule: payload.targetModule,
        declaredMetric: payload.declaredMetric,
        before: before.metrics,
        after: after.metrics,
      });
      this.writeEffect(payload, before.metrics, after.metrics, delta, effect, provenance, started);

      // Plan A — admission judgment on the paired difference (Hoeffding negative
      // upper bound). The validation source is this post-construction sandbox
      // pair, independent of where the candidate was authored; without a
      // primary-metric pair there is no source, so no admission face is written.
      const deltaHat = pairedDelta(before.metrics, after.metrics, this.admission.primaryMetric);
      const admission =
        deltaHat === null
          ? undefined
          : evaluateAdmission({
              deltaHat,
              validationSource: freshValidationSource(
                runId,
                candidateConstructionSource(payload.authoredBy, payload.proposalId),
              ),
              config: this.admission,
            });

      // probe-contrast P1: turn the measured pair into a named behavior contrast
      // record (reference = matched config, candidate = payload applied). A
      // record, not a score; surfaced on the ledger + evidence export.
      const contrast = buildBehaviorContrast({
        contrastId: `${runId}-contrast`,
        at: base.at,
        proposalId: payload.proposalId,
        targetModule: payload.targetModule,
        runId,
        baseSha: this.opts.baseSha,
        before: before.metrics,
        after: after.metrics,
        provenance,
        ...(admission !== undefined ? { admission } : {}),
      });

      return {
        ...base,
        command: after.effectiveCommand,
        before: before.metrics,
        after: after.metrics,
        delta,
        effect,
        contrast,
        outcome: "measured",
        wallClockMs: this.now().getTime() - started,
      };
    } catch (err) {
      return {
        ...base,
        outcome: "failed",
        error: err instanceof Error ? err.message : String(err),
        wallClockMs: this.now().getTime() - started,
      };
    } finally {
      if (handle !== null) {
        this.ops.teardownWorktree(handle);
      }
    }
  }

  /** Clear stale artifacts, then measure. Missing coverage is genuinely missing. */
  private measureAt(
    handle: WorktreeHandle,
    paths: { jsonOutputFile: string; coverageSummaryFile: string },
    tag: string,
  ): MeasureResult {
    const jsonOut = paths.jsonOutputFile.replace(/report\.json$/, `${tag}.json`);
    for (const f of [jsonOut, paths.coverageSummaryFile]) {
      try {
        fs.rmSync(f, { force: true });
      } catch {
        // best-effort
      }
    }
    return this.ops.runMeasurement({
      cwd: handle.dir,
      command: this.opts.command,
      timeoutMs: this.config.singleTimeoutMs,
      jsonOutputFile: jsonOut,
      coverageSummaryFile: paths.coverageSummaryFile,
    });
  }

  private writeEffect(
    payload: CandidatePayload,
    before: Record<string, number>,
    after: Record<string, number>,
    delta: Record<string, number>,
    effect: MeasureEffect,
    provenance: string,
    nowMs: number,
  ): void {
    const record: EffectRecord = {
      proposalId: payload.proposalId,
      beforeMetrics: before,
      afterMetrics: after,
      appliedAt: nowMs,
      measuredAt: nowMs,
      effect,
      delta,
      provenance,
    };
    const existing = this.historyStore.get(payload.proposalId);
    this.historyStore.record({
      proposalId: payload.proposalId,
      title: existing?.title ?? payload.proposalId,
      targetModule: existing?.targetModule ?? (payload.targetModule as unknown as HistoryRecord["targetModule"]),
      action: existing?.action ?? "tune",
      risk: existing?.risk ?? "medium",
      finalStatus: existing?.finalStatus ?? "applied",
      effect: record,
      addedToQueueAt: existing?.addedToQueueAt ?? null,
      appliedAt: existing?.appliedAt ?? null,
      verifiedAt: existing?.verifiedAt ?? null,
      recordedAt: existing?.recordedAt ?? nowMs,
    });
  }

  private alarmEntry(error: string): MeasureRunEntry {
    const at = this.now();
    const runId = `alarm-${at.getTime()}-${this.runIdSeq()}`;
    return {
      runId,
      at: at.toISOString(),
      proposalId: "",
      candidateRef: "",
      targetModule: "process",
      command: this.opts.command,
      worktreeSha: this.opts.baseSha,
      before: null,
      after: null,
      delta: null,
      effect: null,
      provenance: provenanceOf(runId, this.opts.baseSha),
      outcome: "failed",
      error,
      wallClockMs: 0,
    };
  }
}
