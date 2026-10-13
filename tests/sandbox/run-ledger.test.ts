import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  loadMeasureRuns,
  appendMeasureRun,
  MEASURE_RUNS_RELPATH,
  type MeasureRunEntry,
} from "../../src/sandbox/run-ledger.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "runs-"));
}

const measured: MeasureRunEntry = {
  runId: "1-1",
  at: "2026-10-13T00:00:00.000Z",
  proposalId: "p1",
  candidateRef: "human:peter:p1",
  targetModule: "test",
  command: "npx vitest run --reporter=json",
  worktreeSha: "3d8fac1",
  before: { tests: 666, testsPassed: 666, failed: 0 },
  after: { tests: 679, testsPassed: 679, failed: 0 },
  delta: { tests: 13, testsPassed: 13, failed: 0 },
  effect: "neutral",
  provenance: "sandbox-measured:1-1 worktree 3d8fac1, not merged",
  outcome: "measured",
  wallClockMs: 24000,
};

describe("sandbox/run-ledger — append-only, failure retained", () => {
  it("returns [] when absent", () => {
    expect(loadMeasureRuns(tmp())).toEqual([]);
  });

  it("appends without dropping prior entries", () => {
    const ws = tmp();
    appendMeasureRun(measured, ws);
    const failed: MeasureRunEntry = {
      ...measured,
      runId: "1-2",
      proposalId: "p2",
      outcome: "failed",
      error: "payload path escapes worktree",
      before: null,
      after: null,
      delta: null,
      effect: null,
    };
    appendMeasureRun(failed, ws);
    const all = loadMeasureRuns(ws);
    expect(all).toHaveLength(2);
    expect(all[0].runId).toBe("1-1");
    expect(all[1].outcome).toBe("failed");
    expect(all[1].error).toBe("payload path escapes worktree");
    fs.rmSync(ws, { recursive: true, force: true });
  });

  it("writes under .devclaw/rsi-measure-runs.json", () => {
    const ws = tmp();
    appendMeasureRun(measured, ws);
    expect(fs.existsSync(path.join(ws, MEASURE_RUNS_RELPATH))).toBe(true);
    fs.rmSync(ws, { recursive: true, force: true });
  });

  it("a failed entry keeps the audit five-tuple", () => {
    const ws = tmp();
    const failed: MeasureRunEntry = { ...measured, outcome: "failed", error: "boom", before: null, after: null, delta: null, effect: null };
    appendMeasureRun(failed, ws);
    const [e] = loadMeasureRuns(ws);
    expect(e.proposalId).toBe("p1"); // which
    expect(e.at).toBeTruthy(); // when
    expect(e.candidateRef).toBeTruthy(); // who
    expect(e.command).toBeTruthy(); // what command
    expect(e.provenance).toBeTruthy(); // provenance
    fs.rmSync(ws, { recursive: true, force: true });
  });

  it("tolerates an unreadable ledger (no fabrication)", () => {
    const ws = tmp();
    fs.mkdirSync(path.join(ws, ".devclaw"), { recursive: true });
    fs.writeFileSync(path.join(ws, MEASURE_RUNS_RELPATH), "{ broken");
    expect(loadMeasureRuns(ws)).toEqual([]);
    fs.rmSync(ws, { recursive: true, force: true });
  });
});
