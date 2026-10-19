/**
 * probe-contrast P1 — regression guard for the `*-contrast` evidence ref.
 *
 * Edith's acceptance probe (回执 §1) verified end-to-end that a measured
 * candidate's paired contrast surfaces through `deriveEvidenceRefs`, but no
 * in-repo test asserted it. This locks the contract: the ref produced from a
 * cycle record matches the on-disk `contrastId` verbatim, and only candidates
 * belonging to the cycle's PROPOSALS bucket contribute a contrast ref.
 */

import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { buildCycleRecord, deriveEvidenceRefs } from "../../src/interop/cycle-evidence.js";
import { buildBehaviorContrast } from "../../src/sandbox/contrast.js";
import { appendMeasureRun, loadMeasureRuns, type MeasureRunEntry } from "../../src/sandbox/run-ledger.js";
import type { RSICycleResult } from "../../src/rsi_loop.js";
import type { ImprovementProposal } from "../../src/proposer.js";

const WINDOW = { from: 0, to: Number.MAX_SAFE_INTEGER };

function tmpWorkspace(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "rsi-contrast-ref-"));
}

function prop(id: string): ImprovementProposal {
  return {
    id,
    title: `t-${id}`,
    domain: "process",
    description: "d",
    expectedImpact: "i",
    riskLevel: "low",
    sourceFinding: "f",
    regressionDeclaration: { touchedBehaviors: [], potentialRegressions: [], accompaniedTests: [] },
  };
}

function cycleResult(overrides: Partial<RSICycleResult> = {}): RSICycleResult {
  return {
    success: true,
    stageFailed: null,
    snapshot: null,
    analysis: null,
    proposals: [],
    applied: [],
    rejected: [],
    evolve: null,
    message: "test",
    ...overrides,
  };
}

/** A measured entry carrying a paired contrast for `proposalId`. */
function measuredEntry(proposalId: string, runId: string, contrastId: string): MeasureRunEntry {
  const before = { testsPassed: 666, failed: 0, coverageLinesPct: 90 };
  const after = { testsPassed: 679, failed: 0, coverageLinesPct: 96 };
  const provenance = `sandbox-measured:${runId} worktree 3d8fac1, not merged`;
  return {
    runId,
    at: "2026-10-19T00:00:00.000Z",
    proposalId,
    candidateRef: `human:peter:${proposalId}`,
    targetModule: "test",
    command: "npx vitest run",
    worktreeSha: "3d8fac1",
    before,
    after,
    delta: { testsPassed: 13, failed: 0, coverageLinesPct: 6 },
    effect: "improved",
    provenance,
    contrast: buildBehaviorContrast({
      contrastId,
      at: "2026-10-19T00:00:00.000Z",
      proposalId,
      targetModule: "test",
      runId,
      baseSha: "3d8fac1",
      before,
      after,
      provenance,
    }),
    outcome: "measured",
    wallClockMs: 1234,
  };
}

function failedEntry(proposalId: string, runId: string): MeasureRunEntry {
  return {
    runId,
    at: "2026-10-19T00:00:01.000Z",
    proposalId,
    candidateRef: `human:peter:${proposalId}`,
    targetModule: "test",
    command: "npx vitest run",
    worktreeSha: "3d8fac1",
    before: null,
    after: null,
    delta: null,
    effect: null,
    provenance: `sandbox-measured:${runId} worktree 3d8fac1, not merged`,
    outcome: "failed",
    error: "apply failed",
    wallClockMs: 5,
  };
}

describe("probe-contrast P1 — deriveEvidenceRefs *-contrast guard", () => {
  it("a measured candidate's contrast ref matches the on-disk contrastId verbatim", () => {
    const ws = tmpWorkspace();
    appendMeasureRun(measuredEntry("p1", "run-1", "run-1-contrast"), ws);

    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ proposals: [prop("p1")] }),
      stamp: "s1",
      window: WINDOW,
      version: "6.7.0",
    });

    const refs = deriveEvidenceRefs(record, ws);
    const contrastRefs = refs.filter((r) => r.name === "p1-contrast");
    expect(contrastRefs).toHaveLength(1);

    // The ref points at the on-disk contrastId — byte-for-byte.
    const onDisk = loadMeasureRuns(ws).filter((e) => e.contrast !== undefined);
    expect(onDisk).toHaveLength(1);
    expect(contrastRefs[0]?.ref).toBe(`rsi-measure-runs.json#${onDisk[0]!.contrast!.contrastId}`);
    expect(contrastRefs[0]?.ref).toBe("rsi-measure-runs.json#run-1-contrast");
  });

  it("only candidates in the cycle's PROPOSALS bucket contribute a contrast ref", () => {
    const ws = tmpWorkspace();
    appendMeasureRun(measuredEntry("p1", "run-1", "run-1-contrast"), ws);
    appendMeasureRun(measuredEntry("p2", "run-2", "run-2-contrast"), ws); // p2 not in this cycle

    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ proposals: [prop("p1")] }),
      stamp: "s2",
      window: WINDOW,
      version: "6.7.0",
    });

    const names = deriveEvidenceRefs(record, ws).map((r) => r.name);
    expect(names).toContain("p1-contrast");
    expect(names).not.toContain("p2-contrast");
  });

  it("a failed entry (no contrast) never yields a contrast ref", () => {
    const ws = tmpWorkspace();
    appendMeasureRun(failedEntry("p1", "run-3"), ws);

    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ proposals: [prop("p1")] }),
      stamp: "s3",
      window: WINDOW,
      version: "6.7.0",
    });

    expect(deriveEvidenceRefs(record, ws).some((r) => r.name === "p1-contrast")).toBe(false);
  });
});
