/**
 * S4-M1 conformance — WorkspaceEnvironment vs SandboxMeasureLoop.
 *
 * §9.1 golden: the same candidate/spec produces identical metrics, effect and
 * contrast (the environment contributes no admission face — that stays in the
 * orchestrator). Plus the M1 rulings locked by tests: equivalence tolerance,
 * the no-permissions task guard, disabled cost gate, and lifecycle fail-closed.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { SandboxMeasureLoop, labelMeasureEffect } from "../src/sandbox/measure-loop.js";
import { buildBehaviorContrast } from "../src/sandbox/contrast.js";
import { WorkspaceEnvironment } from "../src/environment/workspace-environment.js";
import {
  DISABLED_COST_GATE,
  assertTaskCarriesNoPermissions,
  compareMetric,
} from "../src/environment/types.js";
import type {
  HarnessProfile,
  MeasureSpec,
  TaskEnvelope,
} from "../src/environment/types.js";
import type { CandidatePayload } from "../src/sandbox/payload.js";
import type { WorktreeHandle } from "../src/sandbox/apply-runner.js";
import type { MeasureResult } from "../src/sandbox/measure-runner.js";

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

/** The same metric vector the SandboxMeasureLoop tests use. */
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
  command: "stub",
  timeoutMs: 1_000,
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

/** Inject a command runner that writes the reporter/coverage artifacts. */
function artifactWritingRunner(queue: MeasureResult[]) {
  let i = 0;
  const run = (_command: string, cwd: string): { exitCode: number; stdout: string; stderr: string } => {
    const result = queue[Math.min(i++, queue.length - 1)];
    const metrics = result.metrics ?? {};
    fs.mkdirSync(path.join(cwd, ".measure"), { recursive: true });
    fs.writeFileSync(
      path.join(cwd, ".measure", "report.json"),
      JSON.stringify({
        numTotalTests: metrics.tests,
        numPassedTests: metrics.testsPassed,
        numFailedTests: metrics.failed,
      }),
      "utf-8",
    );
    fs.mkdirSync(path.join(cwd, "coverage"), { recursive: true });
    fs.writeFileSync(
      path.join(cwd, "coverage", "coverage-summary.json"),
      JSON.stringify({ total: { lines: { pct: metrics.coverageLinesPct } } }),
      "utf-8",
    );
    return { exitCode: result.exitCode, stdout: "", stderr: "" };
  };
  return run;
}

function loopWith(queue: MeasureResult[], worktreeDir: string) {
  let i = 0;
  return new SandboxMeasureLoop({
    workspace: tmp("m1-loop-ws-"),
    repoRoot: worktreeDir,
    baseSha: BASE_SHA,
    command: "stub",
    historyStore: undefined,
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

describe("S4-M1 — environment conformance (§9.1 golden)", () => {
  it("same payload/spec ⇒ identical metrics, effect and contrast", async () => {
    const loopQueue = [m({ failed: 1 }), m({ failed: 0, coverageLinesPct: 96 })];
    const envQueue = [m({ failed: 1 }), m({ failed: 0, coverageLinesPct: 96 })];

    const loop = loopWith(loopQueue, tmp("m1-wt-"));
    const entry = loop.runCycle([payload()]).entries[0];
    expect(entry.outcome).toBe("measured");
    expect(entry.contrast).toBeDefined();

    const env = new WorkspaceEnvironment({
      id: "ws-test",
      repoRoot: tmp("m1-env-"),
      applyRun: () => "",
      measureRun: artifactWritingRunner(envQueue),
    });
    const handle = await env.measure.prepare({
      runId: entry.runId,
      base: { kind: "sha", sha: BASE_SHA },
      profile: profile(),
    });
    expect(handle.profileRef).toBe("p@1.0.0");

    const reference = await env.measure.measure(handle, { task: task(), spec, side: "reference" });
    await env.measure.applyCandidate(handle, payload());
    const candidate = await env.measure.measure(handle, { task: task(), spec, side: "candidate" });
    await env.measure.teardown(handle);

    // Metrics are reconstructed through the real runMeasurement parser.
    expect(reference.metrics).toEqual(entry.before);
    expect(candidate.metrics).toEqual(entry.after);

    // Effect labelling stays in the orchestrator, not the environment.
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
    // Admission is an orchestrator face (v6.8.0); the environment must not add it.
    expect("admission" in envContrast).toBe(false);
    const { admission: _admission, ...loopContrastCore } = entry.contrast!;
    expect(envContrast).toEqual(loopContrastCore);
  });

  it("the fail-closed measurement contract survives the adapter", async () => {
    const env = new WorkspaceEnvironment({
      id: "ws-fail",
      repoRoot: tmp("m1-env-fail-"),
      applyRun: () => "",
      measureRun: () => {
        // No reporter written ⇒ main metric lost ⇒ outcome failed, metrics null.
        return { exitCode: 1, stdout: "", stderr: "boom" };
      },
    });
    const handle = await env.measure.prepare({
      runId: "run-fail",
      base: { kind: "sha", sha: BASE_SHA },
      profile: profile(),
    });
    const result = await env.measure.measure(handle, { task: task(), spec, side: "candidate" });
    await env.measure.teardown(handle);

    expect(result.outcome).toBe("failed");
    expect(result.metrics).toBeNull();
    expect(result.error).toMatch(/reporter missing/);
  });
});

describe("S4-M1 — design-review rulings", () => {
  it("equivalence tolerance: integer exact, continuous ±2%, coverage not comparable", () => {
    expect(compareMetric("integer", 10, 10)).toBe("equal");
    expect(compareMetric("integer", 10, 11)).toBe("mismatch");
    expect(compareMetric("continuous", 100, 100)).toBe("equal");
    expect(compareMetric("continuous", 100, 102)).toBe("within-tolerance");
    expect(compareMetric("continuous", 100, 102.01)).toBe("mismatch");
    expect(compareMetric("continuous", 100, 102, 0.01)).toBe("mismatch");
    expect(compareMetric("coverage", 90, 90)).toBe("not-comparable");
  });

  it("a clean task envelope passes; permission keys are rejected (top-level + nested)", () => {
    expect(() => assertTaskCarriesNoPermissions(task())).not.toThrow();
    expect(() =>
      assertTaskCarriesNoPermissions({ ...task(), permissions: ["deploy"] } as unknown as TaskEnvelope),
    ).toThrow(/forbidden permission key/);
    expect(() =>
      assertTaskCarriesNoPermissions({
        ...task(),
        input: { credentials: { value: "x" } },
      } as unknown as TaskEnvelope),
    ).toThrow(/credentials/);
    expect(() =>
      assertTaskCarriesNoPermissions({ ...task(), input: { apiKey: "x" } } as unknown as TaskEnvelope),
    ).toThrow(/apikey/i);
  });

  it("the cost gate slot is disabled by default and always passes", () => {
    expect(
      DISABLED_COST_GATE.evaluate({ deltaS: 0, deltaCost: 99, beta0: 0, beta1: 0 }),
    ).toEqual({ admitted: true, reason: "disabled" });
  });
});

describe("S4-M1 — WorkspaceEnvironment lifecycle", () => {
  const make = () =>
    new WorkspaceEnvironment({
      id: "ws-life",
      repoRoot: tmp("m1-env-life-"),
      applyRun: () => "",
      measureRun: artifactWritingRunner([m()]),
    });

  it("declares M1 capabilities honestly (no task source, no recovery)", async () => {
    const env = make();
    expect(env.capabilities()).toEqual({
      taskSupply: false,
      pairedMeasure: true,
      recovery: [],
      costMetering: "wall-clock",
      isolation: "worktree",
      regimes: false,
    });
    expect(await env.tasks.nextTasks({ limit: 5 })).toEqual([]);
    await expect(env.recovery.snapshot("workdir")).rejects.toThrow(/no recovery primitives/);
    await expect(
      env.recovery.restore({
        id: "p",
        envId: "ws-life",
        scope: "workdir",
        ref: "r",
        createdAt: 0,
      }),
    ).rejects.toThrow(/no recovery primitives/);
  });

  it("rejects an image base, duplicate runId, invalid repeats, and use after teardown", async () => {
    const env = make();
    await expect(
      env.measure.prepare({
        runId: "r1",
        base: { kind: "image", image: "img" },
        profile: profile(),
      }),
    ).rejects.toThrow(/git sha base/);

    const handle = await env.measure.prepare({
      runId: "r2",
      base: { kind: "sha", sha: BASE_SHA },
      profile: profile(),
    });
    await expect(
      env.measure.prepare({ runId: "r2", base: { kind: "sha", sha: BASE_SHA }, profile: profile() }),
    ).rejects.toThrow(/already prepared/);

    // S3: repeats > 1 is supported; only non-positive/invalid counts reject.
    await expect(
      env.measure.measure(handle, { task: task(), spec: { ...spec, repeats: 0 }, side: "reference" }),
    ).rejects.toThrow(/positive integer/);

    await env.measure.teardown(handle);
    await env.measure.teardown(handle); // idempotent
    await expect(
      env.measure.measure(handle, { task: task(), spec, side: "reference" }),
    ).rejects.toThrow(/unknown or torn-down/);
  });

  it("cleans up the worktree when candidate apply fails", async () => {
    const calls: string[][] = [];
    const env = new WorkspaceEnvironment({
      id: "ws-cleanup",
      repoRoot: tmp("m1-env-cleanup-"),
      applyRun: (_file, args) => {
        calls.push(args);
        return "";
      },
      measureRun: artifactWritingRunner([m()]),
    });
    const unsafe = payload({ files: [{ path: "../escape.txt", content: "x" }] });
    await expect(
      env.measure.prepare({
        runId: "r3",
        base: { kind: "sha", sha: BASE_SHA },
        profile: profile(),
        candidate: unsafe,
      }),
    ).rejects.toThrow(/escapes worktree/);
    expect(calls.some((args) => args[0] === "worktree" && args[1] === "remove")).toBe(true);
  });
});
