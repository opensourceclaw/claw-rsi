/**
 * claw-rsi S4-M2 — ContainerEnvironment (design §4/M2, five rulings).
 *
 * A second, genuinely heterogeneous environment behind the M1 contract:
 *  - pinned image digest is mandatory (no mutable tags);
 *  - Podman rootless is the preferred runtime, Docker is an injectable fallback;
 *  - measurement runs INSIDE the container; artifacts are read back from the
 *    bind-mounted workdir through the same runMeasurement parser as M1;
 *  - isolation guards are fixed in the argument builder: workdir-only mount,
 *    `--network none` by default, no privileged, no docker socket, CPU/mem/PID
 *    limits, `no-new-privileges`;
 *  - recovery covers the workdir as a data primitive (snapshot/restore), never
 *    processes.
 *
 * When no runtime is available the real-runtime conformance suite is SKIPPED
 * with an explicit reason (never silently green).
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { applyPayload, type WorktreeHandle } from "../sandbox/apply-runner.js";
import {
  runMeasurement,
  substituteOutputToken,
  type MeasureCommandRunner,
  type MeasureResult,
} from "../sandbox/measure-runner.js";
import { aggregateRepeatMetrics } from "../sandbox/stability.js";
import type { CandidatePayload } from "../sandbox/payload.js";
import {
  assertTaskCarriesNoPermissions,
  type Environment,
  type EnvironmentCapabilities,
  type HarnessProfile,
  type MeasureHandle,
  type MeasureRequest,
  type Measurement,
  type PrepareInput,
  type RecoveryPoint,
  type RecoveryScope,
  type RestoreResult,
  type TaskQuery,
  type TaskSupplyFace,
} from "./types.js";

export const WORK_MOUNT = "/work";

export type ContainerRuntimeKind = "podman" | "docker";

export interface RuntimeCommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/** Injectable command runner (tests stub it; production shells out). */
export type ContainerCommandRunner = (
  executable: string,
  args: string[],
  timeoutMs: number,
) => RuntimeCommandResult;

export interface DetectedRuntime {
  kind: ContainerRuntimeKind;
  executable: string;
}

export class ContainerRuntimeUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContainerRuntimeUnavailableError";
  }
}

/** Podman rootless first (ruling 1), Docker as fallback. */
export function detectContainerRuntime(): DetectedRuntime | null {
  for (const kind of ["podman", "docker"] as const) {
    try {
      execFileSync(kind, ["--version"], {
        encoding: "utf-8",
        timeout: 3_000,
        stdio: ["ignore", "pipe", "pipe"],
      });
      return { kind, executable: kind };
    } catch {
      // try the next runtime
    }
  }
  return null;
}

/** Explicit skip reason for CI (never silently green). */
export function containerRuntimeSkipReason(
  detect: () => DetectedRuntime | null = detectContainerRuntime,
): string | null {
  return detect() === null ? "no container runtime found (podman/docker)" : null;
}

const defaultRunner: ContainerCommandRunner = (executable, args, timeoutMs) => {
  try {
    const stdout = execFileSync(executable, args, {
      encoding: "utf-8",
      timeout: timeoutMs,
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 10 * 1024 * 1024,
    });
    return { exitCode: 0, stdout, stderr: "" };
  } catch (err) {
    const e = err as {
      status?: number | null;
      stdout?: string;
      stderr?: string;
      killed?: boolean;
    };
    return {
      exitCode: typeof e.status === "number" ? e.status : e.killed ? 124 : 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? (err instanceof Error ? err.message : String(err)),
    };
  }
};

export interface ContainerEnvironmentOptions {
  readonly id?: string;
  /** Must be digest-pinned: `repo@sha256:<64 hex>`. */
  readonly image: string;
  /** Host directory holding per-run workdirs and recovery snapshots. */
  readonly workRoot: string;
  readonly runtime?: ContainerRuntimeKind;
  readonly runner?: ContainerCommandRunner;
  /** Test seam for the runtime-missing path. */
  readonly detectRuntime?: () => DetectedRuntime | null;
  readonly memoryLimit?: string;
  readonly cpuLimit?: string;
  readonly pidsLimit?: number;
  readonly network?: "none" | "default";
  readonly pullOnPrepare?: boolean;
  readonly pullTimeoutMs?: number;
}

export interface ContainerRunArgsInput {
  readonly image: string;
  readonly workDir: string;
  readonly command: string;
  readonly memoryLimit: string;
  readonly cpuLimit: string;
  readonly pidsLimit: number;
  readonly network: "none" | "default";
}

const IMAGE_DIGEST_RE = /@sha256:[0-9a-f]{64}$/i;

/**
 * Fixed isolation flags. Exported so the security tests can assert the exact
 * argument set (workdir-only mount, no privileged, no socket, resource limits).
 */
export function buildContainerRunArgs(input: ContainerRunArgsInput): string[] {
  return [
    "run",
    "--rm",
    "--workdir",
    WORK_MOUNT,
    "--network",
    input.network,
    "--memory",
    input.memoryLimit,
    "--cpus",
    input.cpuLimit,
    "--pids-limit",
    String(input.pidsLimit),
    "--security-opt=no-new-privileges",
    "--mount",
    `type=bind,source=${input.workDir},target=${WORK_MOUNT}`,
    input.image,
    "sh",
    "-lc",
    input.command,
  ];
}

interface PreparedState {
  readonly runId: string;
  readonly workDir: string;
  readonly profileRef: string;
}

export class ContainerEnvironment implements Environment {
  readonly id: string;
  readonly kind = "container" as const;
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

  private readonly opts: ContainerEnvironmentOptions & {
    memoryLimit: string;
    cpuLimit: string;
    pidsLimit: number;
    network: "none" | "default";
    pullTimeoutMs: number;
  };
  private readonly runtime: DetectedRuntime;
  private readonly commandRunner: ContainerCommandRunner;
  private readonly states = new Map<string, PreparedState>();

  constructor(options: ContainerEnvironmentOptions) {
    if (!IMAGE_DIGEST_RE.test(options.image)) {
      throw new RangeError(
        `container image must be digest-pinned (repo@sha256:<64 hex>); got ${options.image}`,
      );
    }
    const detected =
      options.runtime !== undefined
        ? { kind: options.runtime, executable: options.runtime }
        : (options.detectRuntime ?? detectContainerRuntime)();
    if (detected === null && options.runner === undefined) {
      throw new ContainerRuntimeUnavailableError(
        "no container runtime found (podman/docker); real-container conformance must be skipped",
      );
    }
    // A runner-injected environment (tests) runs without a detected binary.
    this.runtime = detected ?? { kind: "podman", executable: "podman" };
    this.commandRunner = options.runner ?? defaultRunner;
    this.id = options.id ?? "container";
    this.opts = {
      ...options,
      memoryLimit: options.memoryLimit ?? "2g",
      cpuLimit: options.cpuLimit ?? "2",
      pidsLimit: options.pidsLimit ?? 256,
      network: options.network ?? "none",
      pullTimeoutMs: options.pullTimeoutMs ?? 120_000,
    };
    fs.mkdirSync(path.join(options.workRoot, "runs"), { recursive: true });
    this.tasks = { nextTasks: async (_query: TaskQuery) => [] };
  }

  capabilities(): EnvironmentCapabilities {
    return {
      taskSupply: false,
      pairedMeasure: true,
      recovery: ["workdir"],
      costMetering: "wall-clock",
      isolation: "container",
      regimes: false,
    };
  }

  private async prepare(input: PrepareInput): Promise<MeasureHandle> {
    if (input.base.kind !== "image") {
      throw new RangeError('ContainerEnvironment requires an image base (kind: "image")');
    }
    if (input.base.image !== this.opts.image) {
      throw new RangeError(
        `base image must be the environment's pinned image (${this.opts.image}); got ${input.base.image}`,
      );
    }
    if (!/^[A-Za-z0-9._-]+$/.test(input.runId)) {
      throw new RangeError(`runId must be filesystem-safe: ${JSON.stringify(input.runId)}`);
    }
    if (this.states.has(input.runId)) {
      throw new RangeError(`runId already prepared in environment ${this.id}: ${input.runId}`);
    }

    const workDir = path.join(this.opts.workRoot, "runs", input.runId);
    fs.mkdirSync(workDir, { recursive: true });

    if (this.opts.pullOnPrepare === true) {
      const pull = this.commandRunner(
        this.runtime.executable,
        ["pull", this.opts.image],
        this.opts.pullTimeoutMs,
      );
      if (pull.exitCode !== 0) {
        fs.rmSync(workDir, { recursive: true, force: true });
        throw new Error(
          `container image pull failed (${this.opts.image}): ${pull.stderr.trim() || `exit ${pull.exitCode}`}`,
        );
      }
    }

    if (input.candidate !== undefined) {
      try {
        applyPayload(this.worktreeHandle(input.runId, workDir), input.candidate);
      } catch (err) {
        fs.rmSync(workDir, { recursive: true, force: true });
        throw err;
      }
    }

    const profileRef = `${input.profile.profileId}@${input.profile.version}`;
    this.states.set(input.runId, { runId: input.runId, workDir, profileRef });
    return { runId: input.runId, envId: this.id, profileRef, workDirRef: workDir };
  }

  private async applyCandidate(handle: MeasureHandle, candidate: CandidatePayload): Promise<void> {
    const state = this.require(handle);
    applyPayload(this.worktreeHandle(state.runId, state.workDir), candidate);
  }

  private async measureOne(handle: MeasureHandle, request: MeasureRequest): Promise<Measurement> {
    const state = this.require(handle);
    // Governance guard: task supply never carries authority (ruling requirement).
    assertTaskCarriesNoPermissions(request.task);
    const repeats = request.spec.repeats;
    if (!Number.isInteger(repeats) || repeats < 1) {
      throw new RangeError(`repeats must be a positive integer; got ${repeats}`);
    }

    const containerJson =
      request.spec.artifacts.jsonOutputFile ?? `${WORK_MOUNT}/.measure/report.json`;
    const containerCoverage =
      request.spec.artifacts.coverageSummaryFile ??
      `${WORK_MOUNT}/coverage/coverage-summary.json`;
    const hostJson = hostPathFor(state.workDir, containerJson);
    const hostCoverage = hostPathFor(state.workDir, containerCoverage);

    const substituted = substituteOutputToken(request.spec.command, containerJson);
    if (substituted === null) {
      return this.failed(state, request, `measurement command is missing the {jsonOutputFile} token`);
    }

    const started = Date.now();
    const results: MeasureResult[] = [];
    for (let i = 0; i < repeats; i++) {
      for (const file of [hostJson, hostCoverage]) {
        try {
          fs.rmSync(file, { force: true });
        } catch {
          // best-effort, same as the loop
        }
      }

      let containerExit = 0;
      let containerStderr = "";
      const result = runMeasurement({
        cwd: state.workDir,
        // The injected runner below owns execution; this string is unused.
        command: request.spec.command,
        timeoutMs: request.spec.timeoutMs,
        jsonOutputFile: hostJson,
        coverageSummaryFile: hostCoverage,
        run: (): { exitCode: number; stdout: string; stderr: string } => {
          const executed = this.commandRunner(
            this.runtime.executable,
            buildContainerRunArgs({
              image: this.opts.image,
              workDir: state.workDir,
              command: substituted,
              memoryLimit: this.opts.memoryLimit,
              cpuLimit: this.opts.cpuLimit,
              pidsLimit: this.opts.pidsLimit,
              network: this.opts.network,
            }),
            request.spec.timeoutMs,
          );
          containerExit = executed.exitCode;
          containerStderr = executed.stderr;
          return { exitCode: executed.exitCode, stdout: executed.stdout, stderr: executed.stderr };
        },
      });
      if (!result.ok) {
        return {
          ...this.failed(
            state,
            request,
            diagnoseContainerError(
              result.error ?? "measurement failed",
              containerExit,
              containerStderr,
            ),
          ),
          cost: { wallClockMs: Date.now() - started, tokens: null, caliber: null },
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

  private failed(state: PreparedState, request: MeasureRequest, error: string): Measurement {
    return {
      taskId: request.task.taskId,
      runId: state.runId,
      envId: this.id,
      profileRef: state.profileRef,
      regime: request.task.regime,
      metrics: null,
      cost: { wallClockMs: 0, tokens: null, caliber: null },
      traceRef: null,
      outcome: "failed",
      error,
      measuredAt: Date.now(),
      revealAt: request.task.reveal?.at ?? null,
    };
  }

  private async teardown(handle: MeasureHandle): Promise<void> {
    const state = this.states.get(handle.runId);
    if (state === undefined) return; // idempotent
    fs.rmSync(state.workDir, { recursive: true, force: true });
    this.states.delete(handle.runId);
  }

  /**
   * Data-primitive snapshot of all run workdirs (no processes are touched).
   * The interface has no handle parameter, so the environment-level work root
   * is the snapshot unit.
   */
  private async snapshot(scope: RecoveryScope): Promise<RecoveryPoint> {
    if (scope !== "workdir") {
      throw new RangeError(`ContainerEnvironment supports workdir snapshots only; got ${scope}`);
    }
    const id = `snap-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    const snapDir = path.join(this.opts.workRoot, "snapshots", id);
    fs.mkdirSync(snapDir, { recursive: true });
    const runs = path.join(this.opts.workRoot, "runs");
    if (fs.existsSync(runs)) copyDir(runs, snapDir);
    return {
      id,
      envId: this.id,
      scope: "workdir",
      ref: path.relative(this.opts.workRoot, snapDir),
      createdAt: Date.now(),
    };
  }

  private async restore(point: RecoveryPoint): Promise<RestoreResult> {
    if (point.envId !== this.id) {
      throw new RangeError(`recovery point belongs to environment ${point.envId}, not ${this.id}`);
    }
    if (point.scope !== "workdir") {
      throw new RangeError(`ContainerEnvironment restores workdir snapshots only; got ${point.scope}`);
    }
    const snapshotsRoot = path.resolve(this.opts.workRoot, "snapshots");
    const snapDir = path.resolve(this.opts.workRoot, point.ref);
    if (snapDir !== snapshotsRoot && !snapDir.startsWith(snapshotsRoot + path.sep)) {
      throw new RangeError(`recovery point ref escapes the snapshot root: ${point.ref}`);
    }
    if (!fs.existsSync(snapDir)) {
      throw new RangeError(`recovery point not found: ${point.id}`);
    }
    const runs = path.join(this.opts.workRoot, "runs");
    fs.rmSync(runs, { recursive: true, force: true });
    copyDir(snapDir, runs);
    return { restored: true, scope: "workdir", pointId: point.id };
  }

  private require(handle: MeasureHandle): PreparedState {
    if (handle.envId !== this.id) {
      throw new RangeError(`handle belongs to environment ${handle.envId}, not ${this.id}`);
    }
    const state = this.states.get(handle.runId);
    if (state === undefined) {
      throw new RangeError(`unknown or torn-down measure handle: ${handle.runId}`);
    }
    if (state.workDir !== handle.workDirRef) {
      throw new RangeError(`handle workDirRef does not match prepared workdir: ${handle.runId}`);
    }
    return state;
  }

  private worktreeHandle(runId: string, workDir: string): WorktreeHandle {
    // applyPayload only consumes `dir`; the rest keeps the shape honest.
    return { runId, baseSha: "", dir: workDir, repoRoot: this.opts.workRoot };
  }
}

/** Map a container path under /work to its host path (traversal-safe). */
function hostPathFor(workDir: string, containerPath: string): string {
  if (!containerPath.startsWith(`${WORK_MOUNT}/`)) {
    throw new RangeError(`container artifact path must be under ${WORK_MOUNT}: ${containerPath}`);
  }
  const rel = containerPath.slice(WORK_MOUNT.length + 1);
  const root = path.resolve(workDir);
  const resolved = path.resolve(root, rel);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new RangeError(`container artifact path escapes the workdir: ${containerPath}`);
  }
  return resolved;
}

function diagnoseContainerError(base: string, exitCode: number, stderr: string): string {
  const stderrTail = stderr.trim().slice(0, 500);
  const reason =
    exitCode === 137
      ? "container killed (OOM/SIGKILL)"
      : exitCode === 124
        ? "container timed out"
        : null;
  return [base, reason, stderrTail.length > 0 ? `stderr: ${stderrTail}` : null]
    .filter((part): part is string => part !== null && part.length > 0)
    .join("; ");
}

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else if (entry.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(from), to);
    else fs.copyFileSync(from, to);
  }
}
