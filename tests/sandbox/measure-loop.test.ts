import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { HistoryStore } from "../../src/history-store.js";
import { loadCalibrationRecords } from "../../src/replay/calibration-ledger.js";
import {
  SandboxMeasureLoop,
  labelMeasureEffect,
  feedObservedCalibration,
  observedSpread,
  sampleStd,
} from "../../src/sandbox/measure-loop.js";
import { loadMeasureRuns } from "../../src/sandbox/run-ledger.js";
import type { CandidatePayload } from "../../src/sandbox/payload.js";
import type { WorktreeHandle } from "../../src/sandbox/apply-runner.js";
import { JSON_OUTPUT_TOKEN, type MeasureResult } from "../../src/sandbox/measure-runner.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "loop-"));
}

const payload = (over: Partial<CandidatePayload> = {}): CandidatePayload => ({
  proposalId: "p1",
  targetModule: "test",
  files: [{ path: "tests/a.test.ts", content: "// x\n" }],
  declaredMetric: "coverageLinesPct",
  authoredBy: "human:peter",
  ...over,
});

const m = (over: Partial<Record<string, number>> = {}, effectiveCommand = "stub-effective"): MeasureResult => ({
  ok: true,
  metrics: { tests: 666, testsPassed: 666, failed: 0, coverageLinesPct: 90, coverageBranchesPct: 62, ...over },
  exitCode: 0,
  effectiveCommand,
});

/** Ops stub: measurements are drawn from a queue (before, after, before, after, ...). */
function makeOps(queue: MeasureResult[], teardowns: string[] = []) {
  let i = 0;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wt-"));
  return {
    dir,
    ops: {
      createWorktree: (o: { runId: string }): WorktreeHandle => ({
        runId: o.runId,
        baseSha: "3d8fac1",
        dir,
        repoRoot: dir,
      }),
      applyPayload: () => {},
      teardownWorktree: (h: WorktreeHandle) => {
        teardowns.push(h.dir);
      },
      runMeasurement: (): MeasureResult => queue[Math.min(i++, queue.length - 1)],
    },
  };
}

function loopWith(workspace: string, ops: ReturnType<typeof makeOps>["ops"], config = {}) {
  return new SandboxMeasureLoop({
    workspace,
    repoRoot: workspace,
    baseSha: "3d8fac1",
    command: "npx vitest run --reporter=json",
    config,
    historyStore: new HistoryStore(path.join(workspace, ".devclaw", "rsi-history.json")),
    runIdSeq: (() => {
      let n = 0;
      return () => (n += 1);
    })(),
    ops,
  });
}

describe("sandbox/measure-loop — labelling (rulings R1/R5)", () => {
  it("treats a rising failed count as REGRESSED (0→1 must never be improved)", () => {
    const effect = labelMeasureEffect({
      targetModule: "test",
      declaredMetric: "coverageLinesPct",
      before: { tests: 666, testsPassed: 666, failed: 0, coverageLinesPct: 90 },
      after: { tests: 679, testsPassed: 678, failed: 1, coverageLinesPct: 99 },
    });
    expect(effect).toBe("regressed");
  });

  it("missing declaredMetric ⇒ neutral (fail-closed, no improvement claim)", () => {
    const effect = labelMeasureEffect({
      targetModule: "test",
      before: { testsPassed: 666, failed: 0, coverageLinesPct: 90 },
      after: { testsPassed: 679, failed: 0, coverageLinesPct: 99 },
    });
    expect(effect).toBe("neutral");
  });

  it("a non-measurable declaredMetric ⇒ neutral", () => {
    const effect = labelMeasureEffect({
      targetModule: "test",
      declaredMetric: "notAPresentKey",
      before: { testsPassed: 666, failed: 0 },
      after: { testsPassed: 679, failed: 0 },
    });
    expect(effect).toBe("neutral");
  });

  it("non-test target modules never claim improvement", () => {
    const effect = labelMeasureEffect({
      targetModule: "code",
      declaredMetric: "coverageLinesPct",
      before: { failed: 0, coverageLinesPct: 90 },
      after: { failed: 0, coverageLinesPct: 99 },
    });
    expect(effect).toBe("neutral");
  });

  it("improves only past EFFECT_THRESHOLD on the declared metric", () => {
    const small = labelMeasureEffect({
      targetModule: "test",
      declaredMetric: "coverageLinesPct",
      before: { failed: 0, coverageLinesPct: 90 },
      after: { failed: 0, coverageLinesPct: 92 }, // +2.2% < 5%
    });
    expect(small).toBe("neutral");
    const big = labelMeasureEffect({
      targetModule: "test",
      declaredMetric: "coverageBranchesPct",
      before: { failed: 0, coverageBranchesPct: 62 },
      after: { failed: 0, coverageBranchesPct: 81 }, // +30% > 5%
    });
    expect(big).toBe("improved");
  });
});

describe("sandbox/measure-loop — cycle, provenance, budget, breaker", () => {
  it("runs before/after, writes a measured entry + effect with provenance", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m(), m({ testsPassed: 679, coverageLinesPct: 96, coverageBranchesPct: 81 })]);
    const loop = loopWith(ws, ops);
    const outcome = loop.runCycle([payload()]);
    expect(outcome.entries).toHaveLength(1);
    const e = outcome.entries[0];
    expect(e.outcome).toBe("measured");
    expect(e.before).toMatchObject({ testsPassed: 666 });
    expect(e.after).toMatchObject({ testsPassed: 679 });
    expect(e.effect).toBe("improved"); // declared coverageLinesPct: 90→96 = +6.7% > 5%
    expect(e.provenance).toBe(`sandbox-measured:${e.runId} worktree 3d8fac1, not merged`);

    const hist = new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json"));
    const rec = hist.get("p1");
    expect(rec?.effect?.provenance).toBe(e.provenance); // additive field round-trips
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("records a failed entry (five-tuple) when apply throws, and still tears down", () => {
    const ws = tmp();
    const teardowns: string[] = [];
    const { ops, dir } = makeOps([m(), m()], teardowns);
    const loop = loopWith(ws, {
      ...ops,
      applyPayload: () => {
        throw new Error("payload path escapes worktree");
      },
    });
    const outcome = loop.runCycle([payload()]);
    expect(outcome.entries[0].outcome).toBe("failed");
    expect(outcome.entries[0].error).toMatch(/escapes worktree/);
    expect(teardowns).toHaveLength(1); // no dangling worktree
    const ledger = loadMeasureRuns(ws);
    expect(ledger).toHaveLength(1);
    expect(ledger[0].outcome).toBe("failed");
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("caps the candidate count per cycle (budget)", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m(), m(), m(), m(), m(), m()]);
    const loop = loopWith(ws, ops, { maxCandidatesPerCycle: 2 });
    const outcome = loop.runCycle([payload({ proposalId: "a" }), payload({ proposalId: "b" }), payload({ proposalId: "c" })]);
    expect(outcome.entries.filter((e) => e.outcome === "measured")).toHaveLength(2);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("stops on the wall-clock budget", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m(), m(), m(), m()]);
    let t = 0;
    const loop = new SandboxMeasureLoop({
      workspace: ws,
      repoRoot: dir,
      baseSha: "3d8fac1",
      command: "stub",
      config: { maxCandidatesPerCycle: 3, singleTimeoutMs: 5000 },
      historyStore: new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json")),
      now: () => new Date((t += 8000)),
      runIdSeq: (() => { let n = 0; return () => (n += 1); })(),
      ops,
    });
    const outcome = loop.runCycle([payload({ proposalId: "a" }), payload({ proposalId: "b" }), payload({ proposalId: "c" })]);
    expect(outcome.stoppedByBudget).toBe(true);
    expect(outcome.entries.filter((e) => e.outcome === "measured").length).toBeLessThan(3);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("breaker stops the MEASURE LOOP only; recovery is manual (R7)", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([]);
    const failing = { ...ops, runMeasurement: (): MeasureResult => ({ ok: false, metrics: null, error: "no reporter", exitCode: 1, effectiveCommand: "stub" }) };
    const loop = loopWith(ws, failing, { consecutiveFailureLimit: 3 });
    const outcome = loop.runCycle([payload({ proposalId: "a" }), payload({ proposalId: "b" }), payload({ proposalId: "c" }), payload({ proposalId: "d" })]);
    expect(outcome.breakerTripped).toBe(true);
    expect(loop.isTripped()).toBe(true);

    // Next cycle short-circuits with an alarm entry; nothing else runs.
    const second = loop.runCycle([payload({ proposalId: "e" })]);
    expect(second.breakerTripped).toBe(true);
    expect(second.entries[0].error).toMatch(/breaker open/);

    // Manual recovery only.
    loop.reset();
    expect(loop.isTripped()).toBe(false);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("substitutes the token so before/after write distinct files; ledger records the effective command", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([]);
    fs.mkdirSync(path.join(dir, ".measure"), { recursive: true });
    // Default-runner command carrying the token (no vitest-in-vitest).
    const command = `node -e "require('fs').writeFileSync('${JSON_OUTPUT_TOKEN}', JSON.stringify({numTotalTests:666,numPassedTests:666,numFailedTests:0}))"`;
    const loop = new SandboxMeasureLoop({
      workspace: ws,
      repoRoot: dir,
      baseSha: "3d8fac1",
      command,
      historyStore: new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json")),
      runIdSeq: (() => { let n = 0; return () => (n += 1); })(),
      // git ops stubbed; runMeasurement stays REAL so substitution is exercised end-to-end.
      ops: { createWorktree: ops.createWorktree, applyPayload: ops.applyPayload, teardownWorktree: ops.teardownWorktree },
    });
    const outcome = loop.runCycle([payload({ proposalId: "p1", targetModule: "code" })]);
    expect(outcome.entries[0].outcome).toBe("measured");
    expect(fs.existsSync(path.join(dir, ".measure", "before.json"))).toBe(true);
    expect(fs.existsSync(path.join(dir, ".measure", "after.json"))).toBe(true);

    const ledger = loadMeasureRuns(ws);
    expect(ledger).toHaveLength(1);
    expect(ledger[0].command).not.toContain(JSON_OUTPUT_TOKEN); // never the raw template
    expect(ledger[0].command).toContain("after.json"); // the effective (substituted) command
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(ws, { recursive: true, force: true });
  });
});

describe("sandbox/measure-loop — δ_observed feed (ruling R2)", () => {
  it("computes a conservative spread", () => {
    expect(sampleStd([1, 2, 3])).toBeCloseTo(1, 5);
    expect(observedSpread([1, 2, 3, 4, 5])).toBeGreaterThan(0);
    expect(observedSpread([])).toBe(0);
  });

  it("writes nothing below the sample floor (宁缺毋滥)", () => {
    const ws = tmp();
    fs.mkdirSync(path.join(ws, ".devclaw"), { recursive: true });
    fs.writeFileSync(
      path.join(ws, ".devclaw", "rsi-measure-runs.json"),
      JSON.stringify([{ outcome: "measured", delta: { testsPassed: 1 }, scoreCaliber: undefined }]),
    );
    const result = feedObservedCalibration(ws, { minSamples: 30 });
    expect(result.appended).toHaveLength(0);
    expect(loadCalibrationRecords(ws)).toHaveLength(0);
    fs.rmSync(ws, { recursive: true, force: true });
  });

  it("appends an observed record carrying its native scoreCaliber once ≥ floor", () => {
    const ws = tmp();
    fs.mkdirSync(path.join(ws, ".devclaw"), { recursive: true });
    const entries = Array.from({ length: 30 }, (_, i) => ({
      outcome: "measured",
      delta: { testsPassed: i % 5, coverageLinesPct: (i % 3) * 0.5 },
    }));
    fs.writeFileSync(path.join(ws, ".devclaw", "rsi-measure-runs.json"), JSON.stringify(entries));
    const result = feedObservedCalibration(ws, { minSamples: 30 });
    expect(result.appended.map((r) => r.scoreCaliber).sort()).toEqual(["coverage-lines", "tests-passed"]);
    const records = loadCalibrationRecords(ws);
    expect(records.every((r) => r.calibrationSource === "observed")).toBe(true);
    expect(records.every((r) => r.deltaCalib !== null)).toBe(true);
    fs.rmSync(ws, { recursive: true, force: true });
  });
});
