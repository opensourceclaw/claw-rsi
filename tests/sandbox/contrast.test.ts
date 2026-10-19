import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { HistoryStore } from "../../src/history-store.js";
import { buildBehaviorContrast, CONTRAST_STEPS } from "../../src/sandbox/contrast.js";
import { SandboxMeasureLoop } from "../../src/sandbox/measure-loop.js";
import { loadMeasureRuns } from "../../src/sandbox/run-ledger.js";
import type { CandidatePayload } from "../../src/sandbox/payload.js";
import type { WorktreeHandle } from "../../src/sandbox/apply-runner.js";
import type { MeasureResult } from "../../src/sandbox/measure-runner.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "contrast-"));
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

describe("sandbox/contrast — buildBehaviorContrast", () => {
  it("names both sides and records per-dimension differences plus steps", () => {
    const contrast = buildBehaviorContrast({
      contrastId: "r1-contrast",
      at: "2026-10-19T00:00:00.000Z",
      proposalId: "p1",
      targetModule: "test",
      runId: "r1",
      baseSha: "3d8fac1",
      before: { testsPassed: 666, failed: 0, coverageLinesPct: 90 },
      after: { testsPassed: 679, failed: 0, coverageLinesPct: 96 },
      provenance: "sandbox-measured:r1 worktree 3d8fac1, not merged",
    });

    expect(contrast.reference.name).toBe("reference:matched-config@3d8fac1");
    expect(contrast.candidate.name).toBe("candidate:p1@r1");
    expect(contrast.steps).toEqual([...CONTRAST_STEPS]);

    const byDim = Object.fromEntries(contrast.differences.map((d) => [d.dimension, d]));
    expect(byDim.testsPassed).toMatchObject({ reference: 666, candidate: 679, delta: 13, direction: "higher" });
    expect(byDim.failed).toMatchObject({ delta: 0, direction: "same" });
    expect(byDim.coverageLinesPct).toMatchObject({ delta: 6, direction: "higher" });
  });

  it("skips a dimension present on only one side (no comparable pair)", () => {
    const contrast = buildBehaviorContrast({
      contrastId: "c",
      at: "t",
      proposalId: "p",
      targetModule: "code",
      runId: "r",
      baseSha: "sha",
      before: { a: 1, onlyBefore: 5 },
      after: { a: 2, onlyAfter: 7 },
      provenance: "prov",
    });
    expect(contrast.differences.map((d) => d.dimension)).toEqual(["a"]);
  });
});

describe("sandbox/contrast — measure-loop integration", () => {
  it("a measured entry carries a named reference+candidate contrast into the ledger", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m(), m({ testsPassed: 679, coverageLinesPct: 96 })]);
    const loop = loopWith(ws, ops);
    const outcome = loop.runCycle([payload()]);
    const entry = outcome.entries[0];
    expect(entry.outcome).toBe("measured");
    expect(entry.contrast?.reference.name).toBe("reference:matched-config@3d8fac1");
    expect(entry.contrast?.candidate.name).toBe(`candidate:p1@${entry.runId}`);

    const ledger = loadMeasureRuns(ws);
    expect(ledger[0].contrast?.differences.length).toBeGreaterThan(0);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("no contrast on a failed entry (a failed pair has no both sides)", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m()]);
    const failing = {
      ...ops,
      applyPayload: () => {
        throw new Error("apply failed");
      },
    };
    const loop = loopWith(ws, failing);
    const outcome = loop.runCycle([payload()]);
    expect(outcome.entries[0].outcome).toBe("failed");
    expect(outcome.entries[0].contrast).toBeUndefined();
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("sandbox/contrast — minScore gate (P1 cost control)", () => {
  it("drops below-threshold scored candidates but never gates an unscored one", () => {
    const ws = tmp();
    const { ops, dir } = makeOps([m(), m()]);
    const payloadDir = path.join(ws, "payloads");
    fs.mkdirSync(payloadDir, { recursive: true });
    fs.writeFileSync(
      path.join(payloadDir, "low.json"),
      JSON.stringify(payload({ proposalId: "low", score: 0.2 })),
    );
    fs.writeFileSync(
      path.join(payloadDir, "high.json"),
      JSON.stringify(payload({ proposalId: "high", score: 0.9 })),
    );
    fs.writeFileSync(
      path.join(payloadDir, "unscored.json"),
      JSON.stringify(payload({ proposalId: "unscored" })),
    );

    const gated = new SandboxMeasureLoop({
      workspace: ws,
      repoRoot: dir,
      baseSha: "3d8fac1",
      command: "stub",
      config: { minScore: 0.5 },
      historyStore: new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json")),
      payloadDir,
      runIdSeq: (() => {
        let n = 0;
        return () => (n += 1);
      })(),
      ops,
    });
    const ids = gated.collectCandidates().map((p) => p.proposalId).sort();
    expect(ids).toEqual(["high", "unscored"]);

    // Gate off (default): every payload is collected.
    const open = new SandboxMeasureLoop({
      workspace: ws,
      repoRoot: dir,
      baseSha: "3d8fac1",
      command: "stub",
      historyStore: new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json")),
      payloadDir,
      runIdSeq: (() => {
        let n = 0;
        return () => (n += 1);
      })(),
      ops,
    });
    expect(open.collectCandidates().map((p) => p.proposalId).sort()).toEqual([
      "high",
      "low",
      "unscored",
    ]);
    fs.rmSync(ws, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
