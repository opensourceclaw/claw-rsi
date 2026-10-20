// claw-rsi S3/阶段一 — behavior-vector monitor (alert-only, three gates).

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  appendAlerts,
  buildBehaviorBaseline,
  loadBehaviorVectors,
  monitorBehaviorVectors,
  type BehaviorVector,
} from "../../src/diagnostics/behavior_vector_monitor.js";

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-vector-monitor-"));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function vector(over: Partial<BehaviorVector> = {}): BehaviorVector {
  return {
    schemaVersion: 1,
    runId: "r1",
    pipelineId: "p1",
    capturedAt: 1,
    totalDurationMs: 1_000,
    stageDurations: {},
    errorCount: 0,
    errorSignatures: {},
    filesTouched: ["f1"],
    actorSequence: ["a1"],
    success: true,
    source: "state-only",
    ...over,
  };
}

function baselineOf(over: Partial<BehaviorVector> = {}): BehaviorVector[] {
  return [1, 2, 3].map((n) => vector({ runId: `r${n}`, capturedAt: n, ...over }));
}

describe("behavior vector monitor — baseline", () => {
  it("reports insufficient-data explicitly (no fabricated baseline)", () => {
    const baseline = buildBehaviorBaseline([vector(), vector({ runId: "r2" })]);
    expect(baseline.status).toBe("insufficient-data");
    expect(baseline.samples).toBe(2);
    // Two identical samples do yield a real (zero) band; one sample would not.
    expect(buildBehaviorBaseline([vector()]).durationBandMs).toBeNull();
  });

  it("derives median, noise band, rates and sorted unions", () => {
    const vectors = [
      vector({ runId: "r1", totalDurationMs: 900, filesTouched: ["b"] }),
      vector({ runId: "r2", totalDurationMs: 1_000, filesTouched: ["a"] }),
      vector({ runId: "r3", totalDurationMs: 1_100, success: false, errorCount: 2 }),
    ];
    const baseline = buildBehaviorBaseline(vectors);
    expect(baseline.status).toBe("ready");
    expect(baseline.medianDurationMs).toBe(1_000);
    expect(baseline.durationBandMs).toBe(90);
    expect(baseline.successRate).toBeCloseTo(2 / 3, 6);
    expect(baseline.files).toEqual(["a", "b", "f1"]);
    expect(baseline.actors).toEqual(["a1"]);
    expect(baseline.pipelines).toEqual(["p1"]);
  });
});

describe("behavior vector monitor — alert-only drift", () => {
  it("a stable input produces zero alerts (inside the noise band is suppressed)", () => {
    const report = monitorBehaviorVectors(baselineOf(), [vector({ runId: "r4", capturedAt: 4 })]);
    expect(report.status).toBe("ready");
    expect(report.alerts).toHaveLength(0);
    expect(report.suppressed).toBe(1);
  });

  it("structural changes alert with all three gates attached", () => {
    const report = monitorBehaviorVectors(baselineOf(), [
      vector({
        runId: "r4",
        capturedAt: 4,
        totalDurationMs: 2_000,
        errorCount: 1,
        errorSignatures: { boom: 1 },
        actorSequence: ["a2"],
        filesTouched: ["f2"],
        success: false,
      }),
    ]);
    expect(report.alerts.map((alert) => alert.kind).sort()).toEqual([
      "actor-sequence-change",
      "duration-shift",
      "error-signature-change",
      "files-surface-change",
    ]);
    for (const alert of report.alerts) {
      expect(alert.severity).toBe("alert");
      expect(alert.gates.stability.status).toBe("pass");
      expect(alert.gates.leakage.status).toBe("clear");
      expect(alert.evidence.baseline.samples).toBe(3);
      expect(alert.evidence.observed.totalDurationMs).toBe(2_000);
    }
    const durationAlert = report.alerts.find((alert) => alert.kind === "duration-shift");
    expect(durationAlert?.reason).toContain("exceeds cost envelope");
    expect(durationAlert?.gates.cost.admitted).toBe(false);
  });

  it("a slower run admitted by the cost envelope is suppressed (ΔS buys headroom)", () => {
    const baseline = baselineOf({ success: false });
    const report = monitorBehaviorVectors(baseline, [
      vector({ runId: "r4", capturedAt: 4, totalDurationMs: 1_050, success: true }),
    ]);
    expect(report.alerts).toHaveLength(0);
    expect(report.suppressed).toBe(1);
  });

  it("suppresses duration shifts inside the observed noise band", () => {
    const baseline = [
      vector({ runId: "r1", capturedAt: 1, totalDurationMs: 900 }),
      vector({ runId: "r2", capturedAt: 2, totalDurationMs: 1_000 }),
      vector({ runId: "r3", capturedAt: 3, totalDurationMs: 1_100 }),
    ];
    const report = monitorBehaviorVectors(baseline, [
      vector({ runId: "r4", capturedAt: 4, totalDurationMs: 1_080 }),
    ]);
    expect(report.alerts).toHaveLength(0);
    expect(report.suppressed).toBe(1);
  });

  it("a duration already present in the baseline envelope is not re-alerted", () => {
    const baseline = [
      vector({ runId: "r1", capturedAt: 1, totalDurationMs: 1_000 }),
      vector({ runId: "r2", capturedAt: 2, totalDurationMs: 1_000 }),
      vector({ runId: "r3", capturedAt: 3, totalDurationMs: 1_000 }),
      vector({ runId: "r4", capturedAt: 4, totalDurationMs: 100_000 }),
    ];
    const report = monitorBehaviorVectors(baseline, [
      vector({ runId: "r5", capturedAt: 5, totalDurationMs: 100_000 }),
    ]);
    expect(report.alerts).toHaveLength(0);
    expect(report.suppressed).toBe(1);
  });

  it("success-pattern drift comes from the S3 detector", () => {
    const baseline = baselineOf();
    const observed = [4, 5, 6].map((n) =>
      vector({ runId: `r${n}`, capturedAt: n, success: false }),
    );
    const report = monitorBehaviorVectors(baseline, observed);
    expect(report.alerts).toHaveLength(1);
    expect(report.alerts[0].kind).toBe("success-pattern-change");
    expect(report.alerts[0].reason).toContain("success rate changed");
  });

  it("attaches a leakage flag to the alert instead of dropping it", () => {
    const report = monitorBehaviorVectors(baselineOf(), [
      vector({ runId: "r4", capturedAt: 4, filesTouched: ["run-abcdef123"] }),
    ]);
    expect(report.alerts).toHaveLength(1);
    expect(report.alerts[0].kind).toBe("files-surface-change");
    expect(report.alerts[0].gates.leakage.status).toBe("flagged");
    expect(report.alerts[0].gates.leakage.matches).toContain("run-abcdef123");
  });

  it("stays alert-only: an out-of-envelope run is reported, never blocked", () => {
    const report = monitorBehaviorVectors(baselineOf(), [
      vector({ runId: "r4", capturedAt: 4, totalDurationMs: 5_000 }),
    ]);
    expect(report.alerts).toHaveLength(1);
    expect(report.alerts[0].severity).toBe("alert");
    expect(report.alerts[0].kind).toBe("duration-shift");
    // The observed vector itself is untouched — the monitor is read-only.
    expect(report.observed).toBe(1);
  });
});

describe("behavior vector monitor — IO", () => {
  it("loadBehaviorVectors skips malformed and non-vector lines", () => {
    const file = path.join(tmpDir, "vectors.jsonl");
    fs.writeFileSync(
      file,
      [
        JSON.stringify(vector()),
        "{not json",
        "",
        JSON.stringify({ runId: "r2" }),
        JSON.stringify(vector({ runId: "r3" })),
      ].join("\n"),
      "utf-8",
    );
    expect(loadBehaviorVectors(file).map((entry) => entry.runId)).toEqual(["r1", "r3"]);
    expect(loadBehaviorVectors(path.join(tmpDir, "missing.jsonl"))).toEqual([]);
  });

  it("appendAlerts writes JSONL and is a no-op for an empty set", () => {
    const file = path.join(tmpDir, "nested", "alerts.jsonl");
    expect(appendAlerts([], file)).toEqual({ ok: true, path: file });
    expect(fs.existsSync(file)).toBe(false);

    const report = monitorBehaviorVectors(baselineOf(), [
      vector({ runId: "r4", capturedAt: 4, totalDurationMs: 5_000 }),
    ]);
    const result = appendAlerts(report.alerts, file);
    expect(result.ok).toBe(true);
    const lines = fs.readFileSync(file, "utf-8").trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]).kind).toBe("duration-shift");
  });
});
