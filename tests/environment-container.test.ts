/**
 * S4-M2 — ContainerEnvironment tests.
 *
 * Real-runtime conformance is conditional and SKIPS with an explicit reason when
 * no podman/docker (or RSI_CONTAINER_TEST_IMAGE) is available. The injected-
 * runner suite still exercises the full plumbing and the isolation guards.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  ContainerEnvironment,
  ContainerRuntimeUnavailableError,
  buildContainerRunArgs,
  containerRuntimeSkipReason,
  detectContainerRuntime,
} from "../src/environment/container-environment.js";
import { SandboxMeasureLoop, labelMeasureEffect } from "../src/sandbox/measure-loop.js";
import { buildBehaviorContrast } from "../src/sandbox/contrast.js";
import type { HarnessProfile, MeasureSpec, TaskEnvelope } from "../src/environment/types.js";
import type { CandidatePayload } from "../src/sandbox/payload.js";
import type { WorktreeHandle } from "../src/sandbox/apply-runner.js";
import type { MeasureResult } from "../src/sandbox/measure-runner.js";

const IMAGE = `example.test/rsi@sha256:${"a".repeat(64)}`;
const FIXED_MS = 1760882400000;
const BASE_SHA = "3d8fac1";

function tmp(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

const payload = (over: Partial<CandidatePayload> = {}): CandidatePayload => ({
  proposalId: "p1",
  targetModule: "test",
  files: [{ path: "tests/a.test.ts", content: "// x\n" }],
  declaredMetric: "coverageLinesPct",
  authoredBy: "human:peter",
  ...over,
});

const m = (over: Partial<Record<string, number>> = {}): MeasureResult => ({
  ok: true,
  metrics: { tests: 666, testsPassed: 666, failed: 0, coverageLinesPct: 90, ...over },
  exitCode: 0,
  effectiveCommand: "stub-effective",
});

const task = (over: Partial<TaskEnvelope> = {}): TaskEnvelope => ({
  taskId: "t1",
  input: { prompt: "fix the failing tests" },
  regime: null,
  reveal: null,
  origin: { source: "test", ref: "run-1" },
  ...over,
});

const spec: MeasureSpec = {
  command: "npx vitest run --reporter=json --outputFile={jsonOutputFile}",
  timeoutMs: 5_000,
  repeats: 1,
  artifacts: {},
  primaryMetric: "failed",
  metricSchema: [{ key: "failed", direction: "lower" }],
};

const profile = (): HarnessProfile => ({
  profileId: "p",
  version: "1.0.0",
  contentHash: "sha256:test",
  surfaces: {
    contract: { directives: [] },
    skill: { skills: [] },
    action: { validators: [] },
    trajectory: { monitors: [] },
  },
  provenance: { originRuns: [], evidenceRefs: [], createdAt: FIXED_MS },
});

function writeArtifacts(workDir: string, metrics: Record<string, number>): void {
  fs.mkdirSync(path.join(workDir, ".measure"), { recursive: true });
  fs.writeFileSync(
    path.join(workDir, ".measure", "report.json"),
    JSON.stringify({
      numTotalTests: metrics.tests,
      numPassedTests: metrics.testsPassed,
      numFailedTests: metrics.failed,
    }),
    "utf-8",
  );
  fs.mkdirSync(path.join(workDir, "coverage"), { recursive: true });
  fs.writeFileSync(
    path.join(workDir, "coverage", "coverage-summary.json"),
    JSON.stringify({ total: { lines: { pct: metrics.coverageLinesPct } } }),
    "utf-8",
  );
}

/** Simulated container: writes the reporter into the bind-mounted workdir. */
function fakeRunner(queue: MeasureResult[]) {
  let i = 0;
  return (executable: string, args: string[]) => {
    expect(executable.length).toBeGreaterThan(0);
    const mount = args[args.indexOf("--mount") + 1];
    const source = /source=([^,]+)/.exec(mount)?.[1];
    if (source !== undefined) {
      const result = queue[Math.min(i++, queue.length - 1)];
      writeArtifacts(source, result.metrics ?? {});
    }
    return { exitCode: 0, stdout: "", stderr: "" };
  };
}

function loopWith(queue: MeasureResult[], worktreeDir: string) {
  let i = 0;
  return new SandboxMeasureLoop({
    workspace: tmp("m2-loop-ws-"),
    repoRoot: worktreeDir,
    baseSha: BASE_SHA,
    command: "stub",
    now: () => new Date(FIXED_MS),
    runIdSeq: () => 1,
    ops: {
      createWorktree: (o: { runId: string }): WorktreeHandle => ({
        runId: o.runId,
        baseSha: BASE_SHA,
        dir: worktreeDir,
        repoRoot: worktreeDir,
      }),
      applyPayload: () => {},
      teardownWorktree: () => {},
      runMeasurement: (): MeasureResult => queue[Math.min(i++, queue.length - 1)],
    },
  });
}

describe("S4-M2 — container conformance (injected runner)", () => {
  it("same payload/spec ⇒ identical metrics, effect and contrast core as the loop", async () => {
    const loopQueue = [m({ failed: 1 }), m({ failed: 0, coverageLinesPct: 96 })];
    const envQueue = [m({ failed: 1 }), m({ failed: 0, coverageLinesPct: 96 })];

    const loop = loopWith(loopQueue, tmp("m2-wt-"));
    const entry = loop.runCycle([payload()]).entries[0];
    expect(entry.contrast).toBeDefined();

    const env = new ContainerEnvironment({
      id: "ctr-test",
      image: IMAGE,
      workRoot: tmp("m2-env-"),
      runtime: "podman",
      runner: fakeRunner(envQueue),
    });
    const handle = await env.measure.prepare({
      runId: entry.runId,
      base: { kind: "image", image: IMAGE },
      profile: profile(),
    });
    const reference = await env.measure.measure(handle, { task: task(), spec, side: "reference" });
    await env.measure.applyCandidate(handle, payload());
    const candidate = await env.measure.measure(handle, { task: task(), spec, side: "candidate" });
    await env.measure.teardown(handle);

    expect(reference.metrics).toEqual(entry.before);
    expect(candidate.metrics).toEqual(entry.after);
    expect(
      labelMeasureEffect({
        targetModule: payload().targetModule,
        declaredMetric: payload().declaredMetric,
        before: reference.metrics ?? {},
        after: candidate.metrics ?? {},
      }),
    ).toBe(entry.effect);

    const envContrast = buildBehaviorContrast({
      contrastId: `${entry.runId}-contrast`,
      at: entry.contrast!.at,
      proposalId: payload().proposalId,
      targetModule: payload().targetModule,
      runId: entry.runId,
      baseSha: BASE_SHA,
      before: reference.metrics ?? {},
      after: candidate.metrics ?? {},
      provenance: entry.provenance,
    });
    const { admission: _admission, ...loopCore } = entry.contrast!;
    expect(envContrast).toEqual(loopCore);
    expect("admission" in envContrast).toBe(false);
  });

  it("declares container capabilities and a workdir recovery primitive", () => {
    const env = new ContainerEnvironment({
      image: IMAGE,
      workRoot: tmp("m2-cap-"),
      runtime: "podman",
      runner: fakeRunner([m()]),
    });
    expect(env.capabilities()).toEqual({
      taskSupply: false,
      pairedMeasure: true,
      recovery: ["workdir"],
      costMetering: "wall-clock",
      isolation: "container",
      regimes: false,
    });
    expect(containerRuntimeSkipReason(() => null)).toMatch(/no container runtime/);
  });
});

describe("S4-M2 — isolation guards", () => {
  it("fixed args: workdir-only mount, no network, no privileged/socket, resource limits", () => {
    const args = buildContainerRunArgs({
      image: IMAGE,
      workDir: "/tmp/run-1",
      command: "true",
      memoryLimit: "2g",
      cpuLimit: "2",
      pidsLimit: 256,
      network: "none",
    });
    const joined = args.join(" ");
    expect(joined).toContain("--network none");
    expect(joined).toContain("--security-opt=no-new-privileges");
    expect(joined).toContain("--memory 2g");
    expect(joined).toContain("--cpus 2");
    expect(joined).toContain("--pids-limit 256");
    expect(joined).toContain("type=bind,source=/tmp/run-1,target=/work");
    expect(joined).not.toContain("--privileged");
    expect(joined).not.toContain("docker.sock");
    expect(joined).not.toContain("--cap-add");
    // Only the workdir is mounted.
    expect(args.filter((arg) => arg.includes("type=bind"))).toHaveLength(1);
  });

  it("rejects a non-digest-pinned image and a missing runtime", () => {
    expect(
      () =>
        new ContainerEnvironment({
          image: "example.test/rsi:latest",
          workRoot: tmp("m2-bad-image-"),
          runtime: "podman",
          runner: fakeRunner([m()]),
        }),
    ).toThrow(/digest-pinned/);

    expect(
      () =>
        new ContainerEnvironment({
          image: IMAGE,
          workRoot: tmp("m2-no-runtime-"),
          detectRuntime: () => null,
        }),
    ).toThrow(ContainerRuntimeUnavailableError);
  });

  it("rejects permission-bearing task envelopes (positive + negative)", async () => {
    const env = new ContainerEnvironment({
      image: IMAGE,
      workRoot: tmp("m2-perm-"),
      runtime: "podman",
      runner: fakeRunner([m()]),
    });
    const handle = await env.measure.prepare({
      runId: "perm-run",
      base: { kind: "image", image: IMAGE },
      profile: profile(),
    });

    await expect(
      env.measure.measure(handle, {
        task: { ...task(), permissions: ["deploy"] } as unknown as TaskEnvelope,
        spec,
        side: "candidate",
      }),
    ).rejects.toThrow(/forbidden permission key/);
    await expect(
      env.measure.measure(handle, {
        task: { ...task(), input: { credentials: "x" } } as unknown as TaskEnvelope,
        spec,
        side: "candidate",
      }),
    ).rejects.toThrow(/credentials/);

    const ok = await env.measure.measure(handle, { task: task(), spec, side: "candidate" });
    expect(ok.outcome).toBe("measured");
    await env.measure.teardown(handle);
  });

  it("rejects a base image that differs from the pinned image", async () => {
    const env = new ContainerEnvironment({
      image: IMAGE,
      workRoot: tmp("m2-base-"),
      runtime: "podman",
      runner: fakeRunner([m()]),
    });
    await expect(
      env.measure.prepare({
        runId: "base-run",
        base: { kind: "image", image: `other.test/x@sha256:${"b".repeat(64)}` },
        profile: profile(),
      }),
    ).rejects.toThrow(/pinned image/);
  });
});

describe("S4-M2 — failure modes + recovery", () => {
  it("image pull failure aborts prepare with the pull error", async () => {
    const env = new ContainerEnvironment({
      image: IMAGE,
      workRoot: tmp("m2-pull-"),
      runtime: "podman",
      pullOnPrepare: true,
      runner: () => ({ exitCode: 1, stdout: "", stderr: "manifest unknown" }),
    });
    await expect(
      env.measure.prepare({
        runId: "pull-run",
        base: { kind: "image", image: IMAGE },
        profile: profile(),
      }),
    ).rejects.toThrow(/image pull failed.*manifest unknown/);
  });

  it("diagnoses OOM (137) and timeout (124) explicitly", async () => {
    let exit = 137;
    const env = new ContainerEnvironment({
      image: IMAGE,
      workRoot: tmp("m2-oom-"),
      runtime: "podman",
      runner: () => ({ exitCode: exit, stdout: "", stderr: "killed" }),
    });
    const handle = await env.measure.prepare({
      runId: "oom-run",
      base: { kind: "image", image: IMAGE },
      profile: profile(),
    });

    const oom = await env.measure.measure(handle, { task: task(), spec, side: "candidate" });
    expect(oom.outcome).toBe("failed");
    expect(oom.error).toMatch(/OOM/);

    exit = 124;
    const timedOut = await env.measure.measure(handle, { task: task(), spec, side: "candidate" });
    expect(timedOut.error).toMatch(/timed out/);
    await env.measure.teardown(handle);
  });

  it("snapshots and restores the workdir as a data primitive", async () => {
    const env = new ContainerEnvironment({
      image: IMAGE,
      workRoot: tmp("m2-recovery-"),
      runtime: "podman",
      runner: fakeRunner([m()]),
    });
    const handle = await env.measure.prepare({
      runId: "rec-run",
      base: { kind: "image", image: IMAGE },
      profile: profile(),
    });
    const file = path.join(handle.workDirRef, "state.txt");
    fs.writeFileSync(file, "original", "utf-8");

    const point = await env.recovery.snapshot("workdir");
    fs.writeFileSync(file, "mutated", "utf-8");
    const restored = await env.recovery.restore(point);
    expect(restored).toEqual({ restored: true, scope: "workdir", pointId: point.id });
    expect(fs.readFileSync(file, "utf-8")).toBe("original");

    await expect(env.recovery.snapshot("profile-store")).rejects.toThrow(/workdir snapshots only/);
    await expect(
      env.recovery.restore({ ...point, ref: "../escape" }),
    ).rejects.toThrow(/escapes the snapshot root/);

    await env.measure.teardown(handle);
  });
});

// ── Real-runtime conformance (conditional, explicit skip) ─────────────────────

const detected = detectContainerRuntime();
const realImage = process.env.RSI_CONTAINER_TEST_IMAGE;
const skipReason =
  detected === null
    ? "no podman/docker runtime on this host"
    : realImage === undefined
      ? "RSI_CONTAINER_TEST_IMAGE not set (must be a digest-pinned image)"
      : null;
if (skipReason !== null) {
  console.warn(`[S4-M2] real-runtime conformance SKIPPED: ${skipReason}`);
}

describe.skipIf(skipReason !== null)("S4-M2 — real-runtime conformance", () => {
  it("runs a measurement inside the container and reads the artifact back", async () => {
    const env = new ContainerEnvironment({
      id: "ctr-real",
      image: realImage!,
      workRoot: tmp("m2-real-"),
    });
    const handle = await env.measure.prepare({
      runId: "real-run",
      base: { kind: "image", image: realImage! },
      profile: profile(),
    });
    const result = await env.measure.measure(handle, {
      task: task(),
      spec: {
        ...spec,
        command:
          `printf '{"numTotalTests":1,"numPassedTests":1,"numFailedTests":0}' > {jsonOutputFile}`,
        timeoutMs: 60_000,
      },
      side: "candidate",
    });
    await env.measure.teardown(handle);
    expect(result.outcome).toBe("measured");
    expect(result.metrics).toMatchObject({ tests: 1, testsPassed: 1, failed: 0 });
  });
});
