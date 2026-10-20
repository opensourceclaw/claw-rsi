/**
 * S4 actions-runner environment — fingerprint, probe measurement, lifecycle.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  ActionsRunnerEnvironment,
  type ActionsRunnerFingerprint,
} from "../src/environment/actions-runner-environment.js";
import type { HarnessProfile, MeasureSpec, TaskEnvelope } from "../src/environment/types.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "actions-runner-"));
}

const profile = (): HarnessProfile => ({
  profileId: "actions-runner",
  version: "1.0.0",
  contentHash: "sha256:test",
  surfaces: {
    contract: { directives: [] },
    skill: { skills: [] },
    action: { validators: [] },
    trajectory: { monitors: [] },
  },
  provenance: { originRuns: [], evidenceRefs: [], createdAt: 1 },
});

const task: TaskEnvelope = {
  taskId: "t1",
  input: { prompt: "probe" },
  regime: { id: "environment/actions-runner", source: "declared" },
  reveal: null,
  origin: { source: "test", ref: "r1" },
};

const spec: MeasureSpec = {
  command: "unused",
  timeoutMs: 10_000,
  repeats: 1,
  artifacts: {},
  primaryMetric: "probeDurationMs",
  metricSchema: [{ key: "probeDurationMs", direction: "lower" }],
};

const fingerprint: ActionsRunnerFingerprint = {
  capturedAt: "2026-10-20T00:00:00.000Z",
  mode: "ci",
  os: { platform: "linux", release: "6.8.0", arch: "x64", cpus: 4, totalMemBytes: 1 },
  runtime: { node: "v22.0.0", npm: "10.0.0", git: "git version 2", tsc: null },
  tools: { docker: null, podman: null, python3: "Python 3", jq: null },
  network: { checked: true, ok: true, status: 200, latencyMs: 12 },
  runner: { GITHUB_ACTIONS: "true", RUNNER_OS: "Linux" },
};

const probeLog = {
  schemaVersion: 1,
  runId: "probe-ci-1",
  stdout: ["probe compute: ok (1ms)"],
  errors: [],
  files: {},
  config: { mode: "ci", metrics: { probeDurationMs: 5, probeCount: 4, networkOk: 1 } },
  startedAt: "2026-10-20T00:00:00.000Z",
  endedAt: "2026-10-20T00:00:01.000Z",
};

function runnerWriting(log: unknown, exitCode = 0) {
  return (command: string) => {
    if (exitCode !== 0) return { exitCode, stdout: "", stderr: "probe exploded" };
    const match = /--out\s+"([^"]+)"/.exec(command);
    if (match === null) throw new Error(`no --out in command: ${command}`);
    fs.mkdirSync(path.dirname(match[1]), { recursive: true });
    fs.writeFileSync(match[1], JSON.stringify(log), "utf-8");
    return { exitCode: 0, stdout: "{}", stderr: "" };
  };
}

describe("ActionsRunnerEnvironment", () => {
  it("exposes the injected fingerprint", async () => {
    const env = new ActionsRunnerEnvironment({
      root: tmp(),
      fingerprintProvider: async () => fingerprint,
    });
    expect(await env.fingerprint()).toEqual(fingerprint);
  });

  it("runs the probe suite and maps its metrics/trace into a measurement", async () => {
    const root = tmp();
    const env = new ActionsRunnerEnvironment({
      root,
      runner: runnerWriting(probeLog),
      fingerprintProvider: async () => fingerprint,
      network: false,
    });
    const handle = await env.measure.prepare({
      runId: "probe-1",
      base: { kind: "sha", sha: "unused" },
      profile: profile(),
    });
    await env.measure.applyCandidate(handle, {
      proposalId: "p1",
      targetModule: "test",
      files: [{ path: "card.json", content: "{}" }],
      authoredBy: "human:peter",
    });
    const result = await env.measure.measure(handle, { task, spec, side: "candidate" });
    await env.measure.teardown(handle);

    expect(result.outcome).toBe("measured");
    expect(result.metrics).toEqual({ probeDurationMs: 5, probeCount: 4, networkOk: 1 });
    expect(result.traceRef).toBe(path.join(root, ".devclaw", "actions-runner", "probe-1", "probe.json"));
    expect(result.cost.wallClockMs).toBeGreaterThanOrEqual(0);
  });

  it("fails closed when the probe command fails or produces no log", async () => {
    const root = tmp();
    const env = new ActionsRunnerEnvironment({
      root,
      runner: runnerWriting(probeLog, 1),
      fingerprintProvider: async () => fingerprint,
    });
    const handle = await env.measure.prepare({
      runId: "probe-fail",
      base: { kind: "sha", sha: "unused" },
      profile: profile(),
    });
    const result = await env.measure.measure(handle, { task, spec, side: "candidate" });
    await env.measure.teardown(handle);
    expect(result.outcome).toBe("failed");
    expect(result.metrics).toBeNull();
    expect(result.error).toMatch(/probe exploded/);
  });

  it("declares external/no-recovery capabilities and rejects permission tasks", async () => {
    const env = new ActionsRunnerEnvironment({
      root: tmp(),
      runner: runnerWriting(probeLog),
      fingerprintProvider: async () => fingerprint,
    });
    expect(env.capabilities()).toEqual({
      taskSupply: false,
      pairedMeasure: false,
      recovery: [],
      costMetering: "wall-clock",
      isolation: "external",
      regimes: false,
    });
    expect(await env.tasks.nextTasks({ limit: 5 })).toEqual([]);
    await expect(env.recovery.snapshot("workdir")).rejects.toThrow(/no recovery primitives/);

    const handle = await env.measure.prepare({
      runId: "probe-perm",
      base: { kind: "sha", sha: "unused" },
      profile: profile(),
    });
    await expect(
      env.measure.measure(handle, {
        task: { ...task, permissions: ["x"] } as unknown as TaskEnvelope,
        spec,
        side: "candidate",
      }),
    ).rejects.toThrow(/forbidden permission key/);
    await env.measure.teardown(handle);
  });
});
