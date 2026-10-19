/**
 * claw-rsi S4-M1 — WorkspaceEnvironment (design §5/M1).
 *
 * A zero-copy adapter over the existing sandbox primitives:
 *   createWorktree / applyPayload / teardownWorktree  (apply-runner)
 *   runMeasurement / defaultArtifactPaths             (measure-runner)
 *
 * The existing `SandboxMeasureLoop` is NOT touched. This adapter reproduces its
 * lifecycle (prepare → measure reference → apply → measure candidate → teardown)
 * so M2 can add a container implementation behind the same contract, and the
 * conformance suite can lock behavioural equivalence.
 *
 * Measurement only. There is no task source (empty supply, honest) and no
 * recovery primitive. `repeats > 1` returns per-metric samples for S3's
 * δ_observed estimation.
 */

import * as fs from "node:fs";
import {
  createWorktree,
  applyPayload,
  teardownWorktree,
  type CommandRunner,
  type WorktreeHandle,
} from "../sandbox/apply-runner.js";
import {
  runMeasurement,
  defaultArtifactPaths,
  type MeasureCommandRunner,
  type MeasureResult,
} from "../sandbox/measure-runner.js";
import { aggregateRepeatMetrics } from "../sandbox/stability.js";
import type { CandidatePayload } from "../sandbox/payload.js";
import type {
  Environment,
  EnvironmentCapabilities,
  HarnessProfile,
  MeasureHandle,
  MeasureRequest,
  Measurement,
  PrepareInput,
  RecoveryPoint,
  RecoveryScope,
  RestoreResult,
  TaskQuery,
  TaskSupplyFace,
} from "./types.js";

export interface WorkspaceEnvironmentOptions {
  readonly id?: string;
  /** Repo root the worktrees are cut from. */
  readonly repoRoot: string;
  /** Injectable git runner (tests stub it; production uses execFileSync). */
  readonly applyRun?: CommandRunner;
  /** Injectable measurement command runner (tests stub it; production shells out). */
  readonly measureRun?: MeasureCommandRunner;
}

interface PreparedState {
  readonly worktree: WorktreeHandle;
  readonly profileRef: string;
}

const DEFAULT_ENV_ID = "workspace";

export class WorkspaceEnvironment implements Environment {
  readonly id: string;
  readonly kind = "workspace" as const;
  readonly tasks: TaskSupplyFace;
  readonly measure = {
    prepare: (input: PrepareInput): Promise<MeasureHandle> => this.prepare(input),
    applyCandidate: (handle: MeasureHandle, candidate: CandidatePayload): Promise<void> =>
      this.applyCandidate(handle, candidate),
    measure: (handle: MeasureHandle, request: MeasureRequest): Promise<Measurement> =>
      this.measureOne(handle, request),
    teardown: (handle: MeasureHandle): Promise<void> => this.teardown(handle),
  };
  readonly recovery = {
    snapshot: (scope: RecoveryScope): Promise<RecoveryPoint> => this.snapshot(scope),
    restore: (point: RecoveryPoint): Promise<RestoreResult> => this.restore(point),
  };

  private readonly states = new Map<string, PreparedState>();

  constructor(private readonly opts: WorkspaceEnvironmentOptions) {
    this.id = opts.id ?? DEFAULT_ENV_ID;
    // M1 has no task source. Empty is the honest answer — never fabricate tasks.
    this.tasks = { nextTasks: async (_query: TaskQuery) => [] };
  }

  capabilities(): EnvironmentCapabilities {
    return {
      taskSupply: false,
      pairedMeasure: true,
      recovery: [], // M1 implements no recovery primitive (container M2 does).
      costMetering: "wall-clock",
      isolation: "worktree",
      regimes: false,
    };
  }

  private async prepare(input: PrepareInput): Promise<MeasureHandle> {
    if (input.base.kind !== "sha") {
      throw new RangeError(
        'WorkspaceEnvironment requires a git sha base (kind: "sha"); image bases belong to ContainerEnvironment',
      );
    }
    if (this.states.has(input.runId)) {
      throw new RangeError(`runId already prepared in environment ${this.id}: ${input.runId}`);
    }

    const worktree = createWorktree({
      repoRoot: this.opts.repoRoot,
      runId: input.runId,
      baseSha: input.base.sha,
      ...(this.opts.applyRun !== undefined ? { run: this.opts.applyRun } : {}),
    });
    const profileRef = profileRefOf(input.profile);
    this.states.set(input.runId, { worktree, profileRef });

    if (input.candidate !== undefined) {
      try {
        applyPayload(worktree, input.candidate);
      } catch (err) {
        // Fail closed: never leave a prepared worktree behind on apply failure.
        this.dispose(input.runId);
        throw err;
      }
    }

    return {
      runId: input.runId,
      envId: this.id,
      profileRef,
      workDirRef: worktree.dir,
    };
  }

  private async applyCandidate(handle: MeasureHandle, candidate: CandidatePayload): Promise<void> {
    const state = this.require(handle);
    applyPayload(state.worktree, candidate);
  }

  private async measureOne(handle: MeasureHandle, request: MeasureRequest): Promise<Measurement> {
    const state = this.require(handle);
    const repeats = request.spec.repeats;
    if (!Number.isInteger(repeats) || repeats < 1) {
      throw new RangeError(`repeats must be a positive integer; got ${repeats}`);
    }

    const paths = defaultArtifactPaths(state.worktree.dir);
    const jsonOutputFile = request.spec.artifacts.jsonOutputFile ?? paths.jsonOutputFile;
    const coverageSummaryFile =
      request.spec.artifacts.coverageSummaryFile ?? paths.coverageSummaryFile;

    const started = Date.now();
    const results: MeasureResult[] = [];
    for (let i = 0; i < repeats; i++) {
      // Mirror SandboxMeasureLoop.measureAt: stale artifacts are cleared first,
      // so a failed measurement can never read a prior repeat's reporter.
      for (const file of [jsonOutputFile, coverageSummaryFile]) {
        try {
          fs.rmSync(file, { force: true });
        } catch {
          // best-effort, same as the loop
        }
      }
      const result = runMeasurement({
        cwd: state.worktree.dir,
        command: request.spec.command,
        timeoutMs: request.spec.timeoutMs,
        jsonOutputFile,
        coverageSummaryFile,
        ...(this.opts.measureRun !== undefined ? { run: this.opts.measureRun } : {}),
      });
      if (!result.ok) {
        return {
          taskId: request.task.taskId,
          runId: handle.runId,
          envId: this.id,
          profileRef: state.profileRef,
          regime: request.task.regime,
          metrics: null,
          cost: { wallClockMs: Date.now() - started, tokens: null, caliber: null },
          traceRef: null,
          outcome: "failed",
          ...(result.error !== undefined ? { error: result.error } : {}),
          measuredAt: Date.now(),
          revealAt: request.task.reveal?.at ?? null,
        };
      }
      results.push(result);
    }
    const wallClockMs = Date.now() - started;
    const samples = results.map((result) => result.metrics ?? {});
    const metrics = repeats === 1 ? results[0].metrics : aggregateRepeatMetrics(samples);
    const repeatSamples =
      repeats > 1
        ? Object.fromEntries(
            [...new Set(samples.flatMap((sample) => Object.keys(sample)))]
              .sort()
              .map((key) => [
                key,
                samples
                  .map((sample) => sample[key])
                  .filter((value): value is number => typeof value === "number"),
              ]),
          )
        : undefined;

    return {
      taskId: request.task.taskId,
      runId: handle.runId,
      envId: this.id,
      profileRef: state.profileRef,
      regime: request.task.regime,
      metrics,
      ...(repeatSamples !== undefined ? { repeatSamples } : {}),
      cost: { wallClockMs, tokens: null, caliber: null },
      traceRef: null,
      outcome: "measured",
      measuredAt: Date.now(),
      revealAt: request.task.reveal?.at ?? null,
    };
  }

  private async teardown(handle: MeasureHandle): Promise<void> {
    const state = this.states.get(handle.runId);
    if (state === undefined) return; // idempotent
    this.dispose(handle.runId);
  }

  private async snapshot(_scope: RecoveryScope): Promise<RecoveryPoint> {
    throw new RangeError(
      "WorkspaceEnvironment M1 implements no recovery primitives (capabilities.recovery = [])",
    );
  }

  private async restore(_point: RecoveryPoint): Promise<RestoreResult> {
    throw new RangeError(
      "WorkspaceEnvironment M1 implements no recovery primitives (capabilities.recovery = [])",
    );
  }

  private require(handle: MeasureHandle): PreparedState {
    if (handle.envId !== this.id) {
      throw new RangeError(`handle belongs to environment ${handle.envId}, not ${this.id}`);
    }
    const state = this.states.get(handle.runId);
    if (state === undefined) {
      throw new RangeError(`unknown or torn-down measure handle: ${handle.runId}`);
    }
    if (state.worktree.dir !== handle.workDirRef) {
      throw new RangeError(`handle workDirRef does not match prepared worktree: ${handle.runId}`);
    }
    return state;
  }

  private dispose(runId: string): void {
    const state = this.states.get(runId);
    if (state === undefined) return;
    teardownWorktree(state.worktree, this.opts.applyRun);
    this.states.delete(runId);
  }
}

function profileRefOf(profile: HarnessProfile): string {
  return `${profile.profileId}@${profile.version}`;
}
