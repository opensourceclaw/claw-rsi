/**
 * S3 T-DETECT — deterministic trajectory monitors + behavioral drift.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { monitorTrajectory } from "../src/diagnostics/trajectory_monitor.js";
import { detectBehaviorDrift } from "../src/diagnostics/behavior_drift.js";
import type { TaskRunOutcome } from "../src/diagnostics/behavior_drift.js";
import { buildCycleRecord } from "../src/interop/cycle-evidence.js";
import type { RSICycleResult } from "../src/rsi_loop.js";

describe("S3 — trajectory monitors", () => {
  it("emits repeat/stagnation/budget signals", () => {
    const repeat = monitorTrajectory({
      runId: "r1",
      stdout: ["same", "same", "same"],
      observedAt: 10,
    });
    expect(repeat).toEqual([
      expect.objectContaining({ kind: "repeat", runId: "r1", observedAt: 10 }),
    ]);

    const stagnant = monitorTrajectory({
      runId: "r2",
      stdout: ["observe: no progress for 3 rounds"],
      observedAt: 20,
    });
    expect(stagnant.map((s) => s.kind)).toEqual(["stagnation"]);

    const budget = monitorTrajectory({
      runId: "r3",
      stdout: ["steps=48 budget=48"],
      budget: 48,
      observedAt: 30,
    });
    expect(budget.map((s) => s.kind)).toEqual(["budget"]);

    const exhausted = monitorTrajectory({
      runId: "r4",
      errors: [{ error: "budget exhausted", context: "steps=48" }],
      observedAt: 40,
    });
    expect(exhausted.map((s) => s.kind)).toEqual(["budget"]);
  });

  it("a stable trace emits nothing", () => {
    expect(
      monitorTrajectory({
        runId: "ok",
        stdout: ["observe: health=0.7", "analyze: 1 finding", "propose: ok"],
      }),
    ).toEqual([]);
  });

  it("is read-only: it never writes the ledger", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "s3-readonly-"));
    const ledger = path.join(dir, "ledger.json");
    fs.writeFileSync(ledger, "[]\n", "utf-8");
    const before = fs.readFileSync(ledger, "utf-8");
    monitorTrajectory({ runId: "r", stdout: ["budget exhausted"] });
    expect(fs.readFileSync(ledger, "utf-8")).toBe(before);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("S3 — behavioral drift", () => {
  const run = (
    taskId: string,
    at: number,
    success: boolean,
    pattern: string,
    regime: string | null = "coding/ts",
  ): TaskRunOutcome => ({ taskId, at, success, pattern, regime });

  it("triggers on a success-rate shift in consecutive windows", () => {
    const outcomes = [
      run("a1", 1, true, "path-a"),
      run("a2", 2, true, "path-a"),
      run("a3", 3, true, "path-a"),
      run("b1", 4, false, "path-b"),
      run("b2", 5, false, "path-b"),
      run("b3", 6, false, "path-b"),
    ];
    const signals = detectBehaviorDrift(outcomes);
    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      kind: "behavior-drift",
      regime: "coding/ts",
      windowSize: 3,
      successRateDelta: -1,
      before: { samples: 3, successRate: 1, dominantPattern: "path-a" },
      after: { samples: 3, successRate: 0, dominantPattern: null },
    });
  });

  it("triggers on a dominant-pattern change even with a stable success rate", () => {
    const outcomes = [
      run("a1", 1, true, "path-a"),
      run("a2", 2, true, "path-a"),
      run("a3", 3, true, "path-a"),
      run("b1", 4, true, "path-b"),
      run("b2", 5, true, "path-b"),
      run("b3", 6, true, "path-b"),
    ];
    const signals = detectBehaviorDrift(outcomes);
    expect(signals).toHaveLength(1);
    expect(signals[0].reason).toMatch(/dominant success pattern changed/);
  });

  it("a stable sequence and short sequences do not trigger", () => {
    const stable = Array.from({ length: 6 }, (_, i) => run(`s${i}`, i, true, "path-a"));
    expect(detectBehaviorDrift(stable)).toEqual([]);
    expect(detectBehaviorDrift(stable.slice(0, 5))).toEqual([]);
  });

  it("groups by regime and sorts deterministically", () => {
    const outcomes = [
      ...Array.from({ length: 3 }, (_, i) => run(`ts-a${i}`, i, true, "a", "coding/ts")),
      ...Array.from({ length: 3 }, (_, i) => run(`ts-b${i}`, i + 10, false, "b", "coding/ts")),
      ...Array.from({ length: 3 }, (_, i) => run(`py-a${i}`, i, true, "a", "coding/py")),
      ...Array.from({ length: 3 }, (_, i) => run(`py-b${i}`, i + 10, false, "b", "coding/py")),
    ];
    const signals = detectBehaviorDrift(outcomes);
    expect(signals.map((s) => s.regime)).toEqual(["coding/py", "coding/ts"]);
    expect(detectBehaviorDrift([...outcomes].reverse())).toEqual(signals);
  });

  it("rejects invalid options", () => {
    expect(() => detectBehaviorDrift([], { windowSize: 0 })).toThrow(/windowSize/);
    expect(() => detectBehaviorDrift([], { successRateThreshold: 2 })).toThrow(
      /successRateThreshold/,
    );
  });
});

describe("S3 — driftSignals evidence absence semantics", () => {
  const cycle: RSICycleResult = {
    success: true,
    stageFailed: null,
    snapshot: null,
    analysis: null,
    proposals: [],
    applied: [],
    rejected: [],
    evolve: null,
    message: "test",
  };

  it("is absent when not supplied, absent when empty, present with one signal", () => {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "s3-drift-evidence-"));

    const absent = buildCycleRecord({
      workspace,
      cycle,
      stamp: "s3-drift-a",
      window: { from: 0, to: 1 },
    });
    expect("driftSignals" in absent).toBe(false);
    expect(JSON.stringify(absent).includes('"driftSignals"')).toBe(false);

    const empty = buildCycleRecord({
      workspace,
      cycle,
      stamp: "s3-drift-b",
      window: { from: 0, to: 1 },
      driftSignals: [],
    });
    expect("driftSignals" in empty).toBe(false);
    expect(JSON.stringify(empty).includes('"driftSignals"')).toBe(false);

    const one = buildCycleRecord({
      workspace,
      cycle,
      stamp: "s3-drift-c",
      window: { from: 0, to: 1 },
      driftSignals: [{ kind: "repeat", detail: "line repeated 3x", observedAt: 1 }],
    });
    expect(one.driftSignals).toHaveLength(1);
    expect(JSON.stringify(one)).toContain('"driftSignals"');

    fs.rmSync(workspace, { recursive: true, force: true });
  });
});
