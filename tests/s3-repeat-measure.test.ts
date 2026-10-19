/**
 * S3 T-STAB (integration) — repeats > 1 yields per-metric samples, and the
 * stability floor reads δ_observed from those samples.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { WorkspaceEnvironment } from "../src/environment/workspace-environment.js";
import { estimateNoiseBand, evaluateStabilityFloor } from "../src/sandbox/stability.js";
import type { HarnessProfile, MeasureSpec, TaskEnvelope } from "../src/environment/types.js";
import type { MeasureResult } from "../src/sandbox/measure-runner.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "s3-repeat-"));
}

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
  provenance: { originRuns: [], evidenceRefs: [], createdAt: 1 },
});

const task: TaskEnvelope = {
  taskId: "t1",
  input: { prompt: "x" },
  regime: null,
  reveal: null,
  origin: { source: "test", ref: "r1" },
};

const spec: MeasureSpec = {
  command: "stub",
  timeoutMs: 1_000,
  repeats: 3,
  artifacts: {},
  primaryMetric: "failed",
  metricSchema: [{ key: "failed", direction: "lower" }],
};

/** Writes the reporter/coverage artifacts from a queue of measured results. */
function artifactRunner(queue: MeasureResult[]) {
  let i = 0;
  return (_command: string, cwd: string) => {
    const result = queue[Math.min(i++, queue.length - 1)];
    const metrics = result.metrics ?? {};
    if (result.ok) {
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
    }
    return { exitCode: result.exitCode, stdout: "", stderr: result.error ?? "" };
  };
}

const m = (failed: number, coverageLinesPct = 90): MeasureResult => ({
  ok: true,
  metrics: { tests: 666, testsPassed: 666 - failed, failed, coverageLinesPct },
  exitCode: 0,
  effectiveCommand: "stub",
});

function envWith(queue: MeasureResult[]): WorkspaceEnvironment {
  return new WorkspaceEnvironment({
    id: "ws-repeat",
    repoRoot: tmp("s3-repeat-root-"),
    applyRun: () => "",
    measureRun: artifactRunner(queue),
  });
}

describe("S3 — repeated measurement (T-STAB integration)", () => {
  it("aggregates the median and exposes per-metric repeat samples", async () => {
    const queue = [m(1), m(3), m(2)];
    const env = envWith(queue);
    const handle = await env.measure.prepare({
      runId: "repeat-run",
      base: { kind: "sha", sha: "sha" },
      profile: profile(),
    });
    const result = await env.measure.measure(handle, { task, spec, side: "candidate" });
    await env.measure.teardown(handle);

    expect(result.outcome).toBe("measured");
    expect(result.metrics?.failed).toBe(2); // median(1,3,2)
    expect(result.repeatSamples?.failed).toEqual([1, 3, 2]);

    const band = estimateNoiseBand(result.repeatSamples?.failed ?? []);
    expect(band).not.toBeNull();
    expect(evaluateStabilityFloor(0.2, band).status).toBe("admitted");
    expect(evaluateStabilityFloor(-10, band).status).toBe("rejected");
  });

  it("fails closed when any repeat loses its reporter", async () => {
    const queue = [m(1), { ...m(0), ok: false, error: "boom" }, m(2)];
    const env = envWith(queue);
    const handle = await env.measure.prepare({
      runId: "repeat-fail",
      base: { kind: "sha", sha: "sha" },
      profile: profile(),
    });
    const result = await env.measure.measure(handle, { task, spec, side: "candidate" });
    await env.measure.teardown(handle);

    expect(result.outcome).toBe("failed");
    expect(result.metrics).toBeNull();
    expect(result.repeatSamples).toBeUndefined();
  });

  it("rejects a non-positive repeats value", async () => {
    const env = envWith([m(1)]);
    const handle = await env.measure.prepare({
      runId: "repeat-invalid",
      base: { kind: "sha", sha: "sha" },
      profile: profile(),
    });
    await expect(
      env.measure.measure(handle, { task, spec: { ...spec, repeats: 0 }, side: "candidate" }),
    ).rejects.toThrow(/repeats must be a positive integer/);
    await env.measure.teardown(handle);
  });
});
