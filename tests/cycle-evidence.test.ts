/**
 * claw-rsi v6.0.0-rc.2 — Evidence Interop tests (design §8 A–C; task T2–T3).
 *
 * A: assembly pure-function semantics (stages / proposals / policy window / costs)
 * B: export face + degrade path (no-graph CI) + watermark + re-entry + scheduler hook
 * C: shape locks (fixture byte-equality, slot shapes, ledger-scanner negative space)
 *
 * The degrade path IS the tested path: CI has no claw-graph package, so
 * `graphVerify` is expected to be "skipped-no-graph" throughout. The real-package
 * verification is the NON-CI smoke script (design §8 D).
 */

import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  buildCycleRecord,
  exportCycleEvidence,
  CYCLE_EXPORT_RELPATH,
  EXPORT_STATE_FILE,
} from "../src/interop/cycle-evidence.js";
import type { RSICycleResult } from "../src/rsi_loop.js";
import type { ImprovementProposal } from "../src/proposer.js";
import { HistoryStore } from "../src/history-store.js";
import { EffectTracker } from "../src/effect-tracker.js";
import { RSILoop } from "../src/rsi_loop.js";
import { RSIScheduler } from "../src/scheduler.js";
import { initialPolicy } from "../src/policy/policy-registry.js";
import { upsertPolicy } from "../src/policy/policy-store.js";
import { appendAcceptanceCost } from "../src/diagnostics/budget.js";

const FIXED_NOW = 1758300000000; // epoch ms matching the fixture's stamp (seconds)
const WINDOW = { from: 0, to: FIXED_NOW };

function tmpWorkspace(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "rsi-rc2-"));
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

function addPolicyVersion(ws: string, id: string, createdAt: number, status: "adopted" | "proposed", reportHash?: string): void {
  const base = initialPolicy(createdAt);
  upsertPolicy(ws, {
    ...base,
    id,
    createdAt,
    status,
    evidence: reportHash !== undefined ? { reportHash } : null,
  });
}

// ── A. assembly ─────────────────────────────────────────────────────────────

describe("A — buildCycleRecord (pure assembly)", () => {
  it("success cycle: six completed stages, currentSubStage evolve", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult(),
      stamp: "1758300000",
      window: WINDOW,
      version: "6.0.0-rc.2",
    });
    expect(record.pipelineId).toBe("rsi-cycle-1758300000");
    expect(record.currentStage).toBe("CYCLE");
    expect(record.currentSubStage).toBe("evolve");
    expect(record.subStages.CYCLE).toEqual({
      observe: { status: "completed" },
      reflect: { status: "completed" },
      analyze: { status: "completed" },
      propose: { status: "completed" },
      verify: { status: "completed" },
      evolve: { status: "completed" },
    });
  });

  it("failed cycle: stages cut at stageFailed, later stages absent", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ success: false, stageFailed: "analyze" }),
      stamp: "s2",
      window: WINDOW,
      version: "6.0.0-rc.2",
    });
    expect(record.subStages.CYCLE).toEqual({
      observe: { status: "completed" },
      reflect: { status: "completed" },
      analyze: { status: "failed" },
    });
    expect(record.currentSubStage).toBe("analyze");
  });

  it("proposals: bucket statuses from cycleResult, overridden by history finalStatus", () => {
    const ws = tmpWorkspace();
    const p1 = prop("p1");
    const p2 = prop("p2");
    const p3 = prop("p3");
    const cycle = cycleResult({ proposals: [p1, p2, p3], applied: [p1], rejected: [p2] });
    const history = new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json"));
    history.record({
      proposalId: "p1",
      title: "t",
      targetModule: "mem",
      action: "tune",
      risk: "low",
      finalStatus: "approved",
      effect: null,
      addedToQueueAt: null,
      appliedAt: null,
      verifiedAt: null,
      recordedAt: 1,
    });
    const record = buildCycleRecord({ workspace: ws, cycle, stamp: "s3", window: WINDOW, version: "6.0.0-rc.2" });
    expect(record.subStages.PROPOSALS).toEqual({
      p1: { status: "approved" }, // history wins
      p2: { status: "rejected" },
      p3: { status: "pending" },
    });
  });

  it("policy window: (from, to] filter, short ids, status verbatim, empty bucket omitted", () => {
    const ws = tmpWorkspace();
    addPolicyVersion(ws, "π:3f2a91c7d8e4b6a0", 1000, "adopted");
    addPolicyVersion(ws, "π:0000000000000001", 5000, "proposed");
    const inWindow = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult(),
      stamp: "s4",
      window: { from: 2000, to: 6000 },
      version: "6.0.0-rc.2",
    });
    expect(inWindow.subStages.POLICY).toEqual({ "0000000000000001": { status: "proposed" } });
    const outOfWindow = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult(),
      stamp: "s5",
      window: { from: 6000, to: 9000 },
      version: "6.0.0-rc.2",
    });
    expect("POLICY" in outOfWindow.subStages).toBe(false);
  });

  it("costs: sum of present values; field-level null when records exist but source absent; key omitted without records", () => {
    const ws = tmpWorkspace();
    const noRecords = buildCycleRecord({ workspace: ws, cycle: cycleResult(), stamp: "c0", window: WINDOW, version: "v" });
    expect("acceptanceCost" in noRecords).toBe(false);

    appendAcceptanceCost(ws, { cardId: "card-1", cycles: 1, attempts: 1, tokens: 100, wallClockMs: 111, recordedAt: new Date(1500).toISOString() });
    appendAcceptanceCost(ws, { cardId: "card-2", cycles: 2, attempts: 3, tokens: 200, recordedAt: new Date(1600).toISOString() });
    const summed = buildCycleRecord({ workspace: ws, cycle: cycleResult(), stamp: "c1", window: WINDOW, version: "v" });
    expect(summed.acceptanceCost).toEqual({ tokens: 300, wallClockMs: 111 });

    appendAcceptanceCost(ws, { cardId: "card-3", cycles: 1, attempts: 1, wallClockMs: 200, recordedAt: new Date(1700).toISOString() });
    const onlyWallClock = buildCycleRecord({ workspace: ws, cycle: cycleResult(), stamp: "c2", window: WINDOW, version: "v" });
    expect(onlyWallClock.acceptanceCost).toEqual({ tokens: 300, wallClockMs: 311 });

    // records exist but only outside the window → key omitted
    const windowed = buildCycleRecord({ workspace: ws, cycle: cycleResult(), stamp: "c3", window: { from: 5000, to: 9000 }, version: "v" });
    expect("acceptanceCost" in windowed).toBe(false);
  });

  it("no lifecycle key ever; naming rules hold", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({ workspace: ws, cycle: cycleResult(), stamp: "n1", window: WINDOW, version: "6.0.0-rc.2" });
    expect("lifecycle" in record).toBe(false);
    expect(record.pipelineId).toBe("rsi-cycle-n1");
    expect(record.version).toBe("6.0.0-rc.2");
  });
});

// ── B. export face + degrade + watermark + hooks ────────────────────────────

describe("B — exportCycleEvidence (degrade path is the tested path)", () => {
  it("writes the record + state, degrades to skipped-no-graph without claw-graph", async () => {
    const ws = tmpWorkspace();
    const result = await exportCycleEvidence({ workspace: ws, cycle: cycleResult(), stamp: "e1", now: () => FIXED_NOW });
    expect(result.graphVerify).toBe("skipped-no-graph");
    expect(result.verifyNote?.length).toBeGreaterThan(0);
    const dir = path.join(ws, CYCLE_EXPORT_RELPATH);
    expect(result.file).toBe(path.join(dir, "pipeline-state-rsi-cycle-e1.json"));
    expect(fs.existsSync(result.file!)).toBe(true);
    const state = JSON.parse(fs.readFileSync(path.join(dir, EXPORT_STATE_FILE), "utf-8")) as { lastWindowTo: number };
    expect(state.lastWindowTo).toBe(FIXED_NOW);
  });

  it("dryRun: no file, no state, verification still attempted", async () => {
    const ws = tmpWorkspace();
    const result = await exportCycleEvidence({ workspace: ws, cycle: cycleResult(), stamp: "e2", now: () => FIXED_NOW, dryRun: true });
    expect(result.file).toBeNull();
    expect(result.graphVerify).toBe("skipped-no-graph");
    expect(fs.existsSync(path.join(ws, CYCLE_EXPORT_RELPATH))).toBe(false);
  });

  it("re-entry is first-wins: existing file untouched, reused flagged", async () => {
    const ws = tmpWorkspace();
    const first = await exportCycleEvidence({ workspace: ws, cycle: cycleResult(), stamp: "e3", now: () => FIXED_NOW });
    const before = fs.readFileSync(first.file!, "utf-8");
    const second = await exportCycleEvidence({
      workspace: ws,
      cycle: cycleResult({ message: "different" }),
      stamp: "e3",
      now: () => FIXED_NOW,
    });
    expect(second.reused).toBe(true);
    expect(second.graphVerify).toBe("skipped-existing");
    expect(fs.readFileSync(first.file!, "utf-8")).toBe(before);
  });

  it("watermark advances monotonically and binds the next window", async () => {
    const ws = tmpWorkspace();
    addPolicyVersion(ws, "π:aaaaaaaaaaaaaaaa", 1500, "adopted");
    await exportCycleEvidence({ workspace: ws, cycle: cycleResult(), stamp: "w1", now: () => 2000 });
    const dir = path.join(ws, CYCLE_EXPORT_RELPATH);
    expect((JSON.parse(fs.readFileSync(path.join(dir, EXPORT_STATE_FILE), "utf-8")) as { lastWindowTo: number }).lastWindowTo).toBe(2000);

    // second export: only the NEWER policy version enters (window = watermark → now)
    addPolicyVersion(ws, "π:bbbbbbbbbbbbbbbb", 3000, "proposed");
    const second = await exportCycleEvidence({ workspace: ws, cycle: cycleResult(), stamp: "w2", now: () => 4000 });
    expect(second.record.subStages.POLICY).toEqual({ bbbbbbbbbbbbbbbb: { status: "proposed" } });

    // explicit older window must not regress the watermark
    await exportCycleEvidence({ workspace: ws, cycle: cycleResult(), stamp: "w3", now: () => 5000, window: { from: 0, to: 1000 } });
    expect((JSON.parse(fs.readFileSync(path.join(dir, EXPORT_STATE_FILE), "utf-8")) as { lastWindowTo: number }).lastWindowTo).toBe(4000);
  });

  it("scheduler hook: triggerNow exports when evidenceExport is on", async () => {
    const ws = tmpWorkspace();
    const noopSink = { match: () => [], recordHit: () => {}, store: () => null };
    const loop = new RSILoop({
      config: { evidenceExport: true },
      divergenceLedgerWorkspace: ws,
      errorPatternSink: noopSink,
    });
    const scheduler = new RSIScheduler(loop, { enabled: true, dryRun: true }, undefined, {
      historyStore: new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json")),
      effectTracker: new EffectTracker(path.join(ws, ".devclaw", "rsi-effects.json"), 7),
    });
    await scheduler.triggerNow(true);
    const dir = path.join(ws, CYCLE_EXPORT_RELPATH);
    const files = fs.readdirSync(dir).filter((f) => /^pipeline-state.*\.json$/.test(f));
    expect(files).toHaveLength(1);
  });
});

// ── C. locks ────────────────────────────────────────────────────────────────

describe("C — locks (fixture / slot shape / scanner negative space)", () => {
  it("C1: buildCycleRecord output deep-equals the vendored fixture", () => {
    const ws = tmpWorkspace();
    addPolicyVersion(ws, "π:3f2a91c7d8e4b6a0", 1758290000000, "adopted");
    appendAcceptanceCost(ws, { cardId: "card-1", cycles: 1, attempts: 1, wallClockMs: 300000, recordedAt: new Date(1758295000000).toISOString() });
    const applied = prop("a1b2c3d4");
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ proposals: [applied], applied: [applied] }),
      stamp: "1758300000",
      window: WINDOW,
      version: "6.0.0-rc.2",
    });
    const fixture = JSON.parse(
      fs.readFileSync(path.join(__dirname, "fixtures", "rsi-cycle-minimal.json"), "utf-8")
    ) as unknown;
    expect(record).toEqual(fixture);
  });

  it("C2: acceptanceCost slot shapes (null preserved, numbers summed, no lifecycle)", () => {
    const ws = tmpWorkspace();
    appendAcceptanceCost(ws, { cardId: "card-x", cycles: 1, attempts: 1, wallClockMs: 10, recordedAt: new Date(1500).toISOString() });
    const nullTokens = buildCycleRecord({ workspace: ws, cycle: cycleResult(), stamp: "k1", window: WINDOW, version: "v" });
    expect(nullTokens.acceptanceCost).toEqual({ tokens: null, wallClockMs: 10 });
    expect("lifecycle" in nullTokens).toBe(false);
    for (const entry of Object.values(nullTokens.subStages.CYCLE)) expect(Object.keys(entry)).toEqual(["status"]);
    for (const entry of Object.values(nullTokens.subStages.PROPOSALS)) expect(Object.keys(entry)).toEqual(["status"]);
  });

  it("C3: ledger-scanner negative space — the state file is never a ledger entry", () => {
    const ws = tmpWorkspace();
    return exportCycleEvidence({ workspace: ws, cycle: cycleResult(), stamp: "x1", now: () => FIXED_NOW }).then(() => {
      const scanPattern = /^pipeline-state.*\.json$/;
      expect(scanPattern.test(EXPORT_STATE_FILE)).toBe(false);
      const dir = path.join(ws, CYCLE_EXPORT_RELPATH);
      const all = fs.readdirSync(dir).sort();
      expect(all).toEqual([EXPORT_STATE_FILE, "pipeline-state-rsi-cycle-x1.json"].sort());
      expect(all.filter((f) => scanPattern.test(f))).toEqual(["pipeline-state-rsi-cycle-x1.json"]);
    });
  });
});
