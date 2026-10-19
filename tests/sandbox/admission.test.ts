/**
 * Plan A — admission judgment (Harness-RSI §4.2): paired Hoeffding negative
 * upper bound + a fresh, post-construction validation source.
 *
 * T-ADM: a positive paired difference (or a non-negative bound) ⇒
 *        `admissible:false`, ledger fields complete and auditable.
 * T-FRESH: the validation source names the sandbox measurement and the
 *        construction source it is independent of.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { HistoryStore } from "../../src/history-store.js";
import {
  ADMISSION_CONFIG_DEFAULT,
  candidateConstructionSource,
  evaluateAdmission,
  freshValidationSource,
  hoeffdingUpperBound,
  pairedDelta,
} from "../../src/sandbox/admission.js";
import { SandboxMeasureLoop } from "../../src/sandbox/measure-loop.js";
import { loadMeasureRuns, appendMeasureRun } from "../../src/sandbox/run-ledger.js";
import { buildCycleRecord } from "../../src/interop/cycle-evidence.js";
import type { CandidatePayload } from "../../src/sandbox/payload.js";
import type { WorktreeHandle } from "../../src/sandbox/apply-runner.js";
import type { MeasureResult } from "../../src/sandbox/measure-runner.js";
import type { RSICycleResult } from "../../src/rsi_loop.js";
import type { EvoProposal } from "../../src/evolution/types.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "admission-"));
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

function makeOps(queue: MeasureResult[]) {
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
      teardownWorktree: () => {},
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

describe("admission — Hoeffding rule", () => {
  it("a positive paired difference can never be admitted (T-ADM)", () => {
    const result = evaluateAdmission({ deltaHat: 1, validationSource: "src" });
    expect(result.rule).toBe("paired-hoeffding");
    expect(result.admissible).toBe(false);
    expect(result.bound).toBeGreaterThan(0);
  });

  it("a negative difference whose upper bound is non-negative is not admitted (T-ADM)", () => {
    const result = evaluateAdmission({
      deltaHat: -1,
      validationSource: "src",
      config: { validationSamples: 1, candidatesPerCycle: 3, rounds: 1, delta: 0.05 },
    });
    expect(result.bound).toBeGreaterThan(0);
    expect(result.admissible).toBe(false);
  });

  it("a sufficiently negative bound is admitted", () => {
    const result = evaluateAdmission({
      deltaHat: -3,
      validationSource: "src",
      config: { validationSamples: 10 },
    });
    expect(result.bound).toBeLessThan(0);
    expect(result.admissible).toBe(true);
  });

  it("m ≤ 0 ⇒ +∞ bound, never admitted (no evidence, no fabrication)", () => {
    const result = evaluateAdmission({
      deltaHat: -100,
      validationSource: "src",
      config: { validationSamples: 0 },
    });
    expect(result.bound).toBe(Number.POSITIVE_INFINITY);
    expect(result.admissible).toBe(false);
  });

  it("formula matches Δ̂ + √(2·ln(KT/δ)/m)", () => {
    expect(hoeffdingUpperBound(-3, 10, 3, 0.05)).toBeCloseTo(
      -3 + Math.sqrt((2 * Math.log(60)) / 10),
      12,
    );
  });
});

describe("admission — paired difference + freshness sources", () => {
  it("computes candidate − reference only when both sides have the metric", () => {
    expect(pairedDelta({ failed: 2 }, { failed: 0 }, "failed")).toBe(-2);
    expect(pairedDelta({ failed: 2 }, {}, "failed")).toBeNull();
    expect(pairedDelta({}, { failed: 0 }, "failed")).toBeNull();
  });

  it("the fresh validation source names both the measurement and the construction source", () => {
    const construction = candidateConstructionSource("human:peter", "p1");
    const source = freshValidationSource("run-1", construction);
    expect(source).toBe(
      "sandbox-measured-pair:run-1 (fresh, independent of candidate-authored:human:peter:p1)",
    );
  });
});

describe("admission — measure-loop ledger (T-ADM/T-FRESH)", () => {
  it("a measured pair carries the full admission face with a fresh source", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m({ failed: 1 }), m({ failed: 0 })]);
    const loop = loopWith(ws, ops);
    const outcome = loop.runCycle([payload()]);
    const entry = outcome.entries[0];

    expect(entry.outcome).toBe("measured");
    const admission = entry.contrast?.admission;
    expect(admission).toBeDefined();
    expect(admission).toMatchObject({
      rule: "paired-hoeffding",
      deltaHat: -1,
      delta: 0.05,
      m: 1,
    });
    expect(admission?.validationSource).toBe(
      `sandbox-measured-pair:${entry.runId} (fresh, independent of candidate-authored:human:peter:p1)`,
    );

    const ledger = loadMeasureRuns(ws);
    expect(ledger[0].contrast?.admission?.admissible).toBe(false);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("admits only when the config gives enough fresh samples", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m({ failed: 1 }), m({ failed: 0 })]);
    const loop = loopWith(ws, ops, { admission: { validationSamples: 10 } });
    const outcome = loop.runCycle([payload()]);
    expect(outcome.entries[0].contrast?.admission?.admissible).toBe(true);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("K defaults to maxCandidatesPerCycle and δ/T/m are configurable", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m({ failed: 1 }), m({ failed: 0 })]);
    const loop = loopWith(ws, ops, {
      maxCandidatesPerCycle: 7,
      admission: { rounds: 2, delta: 0.01, validationSamples: 10 },
    });
    const outcome = loop.runCycle([payload()]);
    const admission = outcome.entries[0].contrast?.admission;
    const expected = -1 + Math.sqrt((2 * Math.log((7 * 2) / 0.01)) / 10);
    expect(admission?.delta).toBe(0.01);
    expect(admission?.m).toBe(10);
    expect(admission?.bound).toBeCloseTo(expected, 12);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("no primary-metric pair ⇒ no admission face (absent, not fabricated)", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m(), m()]);
    const loop = loopWith(ws, ops, { admission: { primaryMetric: "notAPresentKey" } });
    const outcome = loop.runCycle([payload()]);
    expect(outcome.entries[0].outcome).toBe("measured");
    expect(outcome.entries[0].contrast?.admission).toBeUndefined();
    expect("admission" in (outcome.entries[0].contrast ?? {})).toBe(false);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("admission — evidence export", () => {
  it("candidates[].admission is sourced from the latest measured contrast", () => {
    const ws = tmp();
    const proposal: EvoProposal = {
      id: "p1",
      title: "t",
      targetModule: "cog",
      action: "tune",
      currentValue: 0.5,
      expectedValue: 0.55,
      risk: "low",
      rationale: "a measured candidate",
      createdAt: 1,
    };
    const cycle: RSICycleResult = {
      success: true,
      stageFailed: null,
      snapshot: null,
      analysis: null,
      proposals: [],
      applied: [],
      rejected: [],
      evolve: {
        proposals: [proposal],
        validated: [proposal],
        rejected: [],
        rollbacks: [],
        auditLog: [],
      },
      message: "test",
    };
    const admission = evaluateAdmission({
      deltaHat: -1,
      validationSource: freshValidationSource("run-9", "candidate-authored:human:peter:p1"),
    });
    appendMeasureRun(
      {
        runId: "run-9",
        at: "2026-10-19T00:00:00.000Z",
        proposalId: "p1",
        candidateRef: "human:peter:p1",
        targetModule: "test",
        command: "stub",
        worktreeSha: "3d8fac1",
        before: { failed: 1 },
        after: { failed: 0 },
        delta: { failed: -1 },
        effect: "neutral",
        provenance: "sandbox-measured:run-9 worktree 3d8fac1, not merged",
        contrast: {
          contrastId: "run-9-contrast",
          at: "2026-10-19T00:00:00.000Z",
          proposalId: "p1",
          targetModule: "test",
          reference: { name: "reference", runId: "run-9", sha: "3d8fac1", metrics: { failed: 1 } },
          candidate: { name: "candidate", runId: "run-9", sha: "3d8fac1", metrics: { failed: 0 } },
          differences: [],
          steps: [],
          provenance: "sandbox-measured:run-9 worktree 3d8fac1, not merged",
          admission,
        },
        outcome: "measured",
        wallClockMs: 1,
      },
      ws,
    );

    const record = buildCycleRecord({
      workspace: ws,
      cycle,
      stamp: "t1",
      window: { from: 0, to: 1 },
      includeCandidates: true,
    });
    expect(record.candidates?.[0].admission).toEqual(admission);
    expect(record.candidates?.[0].admission?.rule).toBe("paired-hoeffding");
    fs.rmSync(ws, { recursive: true, force: true });
  });

  it("no measured admission ⇒ the field is absent (no fabrication)", () => {
    const ws = tmp();
    const proposal: EvoProposal = {
      id: "p2",
      title: "t",
      targetModule: "cog",
      action: "tune",
      currentValue: 0.5,
      expectedValue: 0.55,
      risk: "low",
      rationale: "an unmeasured candidate",
      createdAt: 1,
    };
    const cycle: RSICycleResult = {
      success: true,
      stageFailed: null,
      snapshot: null,
      analysis: null,
      proposals: [],
      applied: [],
      rejected: [],
      evolve: {
        proposals: [proposal],
        validated: [],
        rejected: [],
        rollbacks: [],
        auditLog: [],
      },
      message: "test",
    };
    const record = buildCycleRecord({
      workspace: ws,
      cycle,
      stamp: "t2",
      window: { from: 0, to: 1 },
      includeCandidates: true,
    });
    expect("admission" in (record.candidates?.[0] ?? {})).toBe(false);
    fs.rmSync(ws, { recursive: true, force: true });
  });
});

describe("admission — defaults", () => {
  it("documented conservative defaults", () => {
    expect(ADMISSION_CONFIG_DEFAULT).toEqual({
      delta: 0.05,
      candidatesPerCycle: 3,
      rounds: 1,
      validationSamples: 1,
      primaryMetric: "failed",
    });
  });
});
