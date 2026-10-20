/**
 * claw-rsi S4 — ActionsRunnerEnvironment (second real environment, profile A).
 *
 * Represents a GitHub Actions runner behind the M1 Environment contract. The
 * runner is EPHEMERAL and external: there is no local worktree lifecycle to
 * own, so this adapter is a probe harness — `measure` executes the same
 * `scripts/probe-suite.mjs` that the CI workflow runs and reads its structured
 * execution-log record back. `fingerprint()` captures OS/kernel/Node/toolchain/
 * network/runner facts for the environment comparison and migration replay.
 *
 * No credentials are used. Network probing is enabled by default but tolerant.
 * Recovery is not supported (no data primitive exists on an ephemeral runner).
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as https from "node:https";
import { applyPayload, type WorktreeHandle } from "../sandbox/apply-runner.js";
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

export interface ActionsRunnerFingerprint {
  capturedAt: string;
  mode: "local" | "ci";
  os: {
    platform: string;
    release: string;
    arch: string;
    cpus: number;
    totalMemBytes: number;
  };
  runtime: {
    node: string;
    npm: string | null;
    git: string | null;
    tsc: string | null;
  };
  tools: Record<string, string | null>;
  network: {
    checked: boolean;
    ok: boolean;
    status: number | null;
    latencyMs: number | null;
    error?: string;
  };
  runner: Record<string, string | null>;
}

export interface ProbeCommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type ProbeCommandRunner = (
  command: string,
  cwd: string,
  timeoutMs: number,
) => ProbeCommandResult;

export interface ActionsRunnerEnvironmentOptions {
  readonly id?: string;
  /** Repo root (the probe script path and CI workspace live here). */
  readonly root: string;
  readonly probeCommand?: string;
  readonly runner?: ProbeCommandRunner;
  readonly fingerprintProvider?: () => Promise<ActionsRunnerFingerprint>;
  /** Default true; tests pass false to avoid external calls. */
  readonly network?: boolean;
  readonly timeoutMs?: number;
}

const DEFAULT_PROBE_COMMAND = "node scripts/probe-suite.mjs";
const DEFAULT_TIMEOUT_MS = 60_000;

const defaultRunner: ProbeCommandRunner = (command, cwd, timeoutMs) => {
  try {
    const stdout = execFileSync("sh", ["-lc", command], {
      cwd,
      encoding: "utf-8",
      timeout: timeoutMs,
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 10 * 1024 * 1024,
    });
    return { exitCode: 0, stdout, stderr: "" };
  } catch (err) {
    const e = err as { status?: number | null; stdout?: string; stderr?: string; killed?: boolean };
    return {
      exitCode: typeof e.status === "number" ? e.status : e.killed ? 124 : 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? (err instanceof Error ? err.message : String(err)),
    };
  }
};

function toolVersion(cmd: string, args: string[]): string | null {
  try {
    const out = execFileSync(cmd, args, {
      encoding: "utf-8",
      timeout: 3_000,
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}

function probeNetwork(): Promise<ActionsRunnerFingerprint["network"]> {
  return new Promise((resolve) => {
    const started = Date.now();
    const req = https.request(
      {
        hostname: "registry.npmjs.org",
        path: "/",
        method: "HEAD",
        timeout: 5_000,
      },
      (res) => {
        res.resume();
        resolve({
          checked: true,
          ok: (res.statusCode ?? 0) > 0,
          status: res.statusCode ?? null,
          latencyMs: Date.now() - started,
        });
      },
    );
    req.on("timeout", () => {
      req.destroy(new Error("timeout"));
    });
    req.on("error", (err) => {
      resolve({
        checked: true,
        ok: false,
        status: null,
        latencyMs: Date.now() - started,
        error: err.message,
      });
    });
    req.end();
  });
}

export async function collectActionsRunnerFingerprint(
  opts: { network?: boolean } = {},
): Promise<ActionsRunnerFingerprint> {
  const network =
    opts.network === false
      ? { checked: false, ok: false, status: null, latencyMs: null }
      : await probeNetwork();
  const runnerKeys = [
    "CI",
    "GITHUB_ACTIONS",
    "GITHUB_RUN_ID",
    "GITHUB_WORKFLOW",
    "RUNNER_OS",
    "RUNNER_ARCH",
    "RUNNER_NAME",
  ];
  const runner: Record<string, string | null> = {};
  for (const key of runnerKeys) runner[key] = process.env[key] ?? null;

  return {
    capturedAt: new Date().toISOString(),
    mode: process.env.GITHUB_ACTIONS === "true" ? "ci" : "local",
    os: {
      platform: process.platform,
      release: os.release(),
      arch: process.arch,
      cpus: os.cpus().length,
      totalMemBytes: os.totalmem(),
    },
    runtime: {
      node: process.version,
      npm: toolVersion("npm", ["--version"]),
      git: toolVersion("git", ["--version"]),
      tsc: toolVersion("npx", ["tsc", "--version"]),
    },
    tools: {
      docker: toolVersion("docker", ["--version"]),
      podman: toolVersion("podman", ["--version"]),
      python3: toolVersion("python3", ["--version"]),
      jq: toolVersion("jq", ["--version"]),
    },
    network,
    runner,
  };
}

interface PreparedState {
  readonly runId: string;
  readonly workDir: string;
  readonly profileRef: string;
}

function readJson(file: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf-8"));
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function isFourFieldLog(value: Record<string, unknown> | null): value is Record<string, unknown> {
  return (
    value !== null &&
    Array.isArray(value.stdout) &&
    Array.isArray(value.errors) &&
    value.files !== null &&
    typeof value.files === "object" &&
    !Array.isArray(value.files) &&
    value.config !== null &&
    typeof value.config === "object"
  );
}

export class ActionsRunnerEnvironment implements Environment {
  readonly id: string;
  readonly kind = "actions-runner" as const;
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

  private readonly runner: ProbeCommandRunner;
  private readonly probeCommand: string;
  private readonly timeoutMs: number;
  private readonly states = new Map<string, PreparedState>();

  constructor(private readonly opts: ActionsRunnerEnvironmentOptions) {
    this.id = opts.id ?? "actions-runner";
    this.runner = opts.runner ?? defaultRunner;
    this.probeCommand = opts.probeCommand ?? DEFAULT_PROBE_COMMAND;
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.tasks = { nextTasks: async (_query: TaskQuery) => [] };
  }

  capabilities(): EnvironmentCapabilities {
    return {
      taskSupply: false,
      pairedMeasure: false,
      recovery: [],
      costMetering: "wall-clock",
      isolation: "external",
      regimes: false,
    };
  }

  fingerprint(): Promise<ActionsRunnerFingerprint> {
    return (
      this.opts.fingerprintProvider?.() ??
      collectActionsRunnerFingerprint({ network: this.opts.network !== false })
    );
  }

  private async prepare(input: PrepareInput): Promise<MeasureHandle> {
    if (!/^[A-Za-z0-9._-]+$/.test(input.runId)) {
      throw new RangeError(`runId must be filesystem-safe: ${JSON.stringify(input.runId)}`);
    }
    if (this.states.has(input.runId)) {
      throw new RangeError(`runId already prepared in environment ${this.id}: ${input.runId}`);
    }
    const workDir = path.join(this.opts.root, ".devclaw", "actions-runner", input.runId);
    fs.mkdirSync(workDir, { recursive: true });
    if (input.candidate !== undefined) {
      try {
        applyPayload(this.handleFor(input.runId, workDir), input.candidate);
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
    applyPayload(this.handleFor(state.runId, state.workDir), candidate);
  }

  private async measureOne(handle: MeasureHandle, request: MeasureRequest): Promise<Measurement> {
    const state = this.require(handle);
    assertTaskCarriesNoPermissions(request.task);
    const logPath = path.join(state.workDir, "probe.json");
    const mode = process.env.GITHUB_ACTIONS === "true" ? "ci" : "local";
    const noNetwork = this.opts.network === false ? " --no-network" : "";
    const command = `${this.probeCommand} --out ${JSON.stringify(logPath)} --mode ${mode}${noNetwork}`;
    const started = Date.now();
    const executed = this.runner(command, this.opts.root, this.timeoutMs);
    const wallClockMs = Date.now() - started;
    const log = readJson(logPath);

    if (executed.exitCode !== 0 || !isFourFieldLog(log)) {
      const detail =
        executed.stderr.trim() ||
        (log === null ? `probe log missing/unreadable at ${logPath}` : "probe log missing required fields");
      return {
        taskId: request.task.taskId,
        runId: handle.runId,
        envId: this.id,
        profileRef: state.profileRef,
        regime: request.task.regime,
        metrics: null,
        cost: { wallClockMs, tokens: null, caliber: null },
        traceRef: logPath,
        outcome: "failed",
        error: detail,
        measuredAt: Date.now(),
        revealAt: request.task.reveal?.at ?? null,
      };
    }

    const config = (log.config ?? {}) as Record<string, unknown>;
    const rawMetrics = config.metrics;
    let metrics: Record<string, number> | null = null;
    if (rawMetrics !== null && typeof rawMetrics === "object" && !Array.isArray(rawMetrics)) {
      const numeric = Object.entries(rawMetrics as Record<string, unknown>).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === "number" && Number.isFinite(entry[1]),
      );
      if (numeric.length > 0) metrics = Object.fromEntries(numeric);
    }

    return {
      taskId: request.task.taskId,
      runId: handle.runId,
      envId: this.id,
      profileRef: state.profileRef,
      regime: request.task.regime,
      metrics,
      cost: { wallClockMs, tokens: null, caliber: null },
      traceRef: logPath,
      outcome: "measured",
      measuredAt: Date.now(),
      revealAt: request.task.reveal?.at ?? null,
    };
  }

  private async teardown(handle: MeasureHandle): Promise<void> {
    const state = this.states.get(handle.runId);
    if (state === undefined) return;
    fs.rmSync(state.workDir, { recursive: true, force: true });
    this.states.delete(handle.runId);
  }

  private async snapshot(scope: RecoveryScope): Promise<RecoveryPoint> {
    throw new RangeError(
      `ActionsRunnerEnvironment supports no recovery primitives (ephemeral runner; scope=${scope})`,
    );
  }

  private async restore(point: RecoveryPoint): Promise<RestoreResult> {
    throw new RangeError(
      `ActionsRunnerEnvironment supports no recovery primitives (ephemeral runner; point=${point.id})`,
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
    if (state.workDir !== handle.workDirRef) {
      throw new RangeError(`handle workDirRef does not match prepared workdir: ${handle.runId}`);
    }
    return state;
  }

  private handleFor(runId: string, workDir: string): WorktreeHandle {
    return { runId, baseSha: "", dir: workDir, repoRoot: this.opts.root };
  }
}
