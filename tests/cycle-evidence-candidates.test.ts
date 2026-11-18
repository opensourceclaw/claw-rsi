/**
 * claw-rsi v7 E1 — Evidence six-tuple tests (design §8 A–D).
 *
 * A: candidate six-tuple assembly (component / hypothesis / accepted / negative
 *    evidence retained / absent-vs-null field semantics).
 * B: feature-flag layering (evidenceExport outer, candidateEvidence inner).
 * C: locks (cand-off byte-lock to the rc.3 fixture, cand-on to the new fixture,
 *    taxonomy whitelist guard).
 *
 * The degrade path IS the tested path (no claw-graph in CI): graphVerify is
 * expected to be "skipped-no-graph" throughout. The real-package verification is
 * the NON-CI smoke script (design §8 D).
 */

import { describe, expect, it, vi } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  buildCycleRecord,
  exportCycleEvidence,
  SCORE_DELTA_PRIMARY_KEYS,
} from "../src/interop/cycle-evidence.js";
import type { RSICycleResult } from "../src/rsi_loop.js";
import { RSILoop } from "../src/rsi_loop.js";
import type { ImprovementProposal } from "../src/proposer.js";
import type { EvoProposal, EvoTarget, EvolveReport } from "../src/evolution/types.js";
import { COMPONENT_TAGS, isComponentTag, TARGET_TO_COMPONENT } from "../src/evolution/types.js";
import { HistoryStore, type HistoryRecord } from "../src/history-store.js";
import { recordPrediction } from "../src/evolution/prediction_ledger.js";
import type { EffectRecord } from "../src/effect-tracker.js";
import { appendAcceptanceCost } from "../src/diagnostics/budget.js";
import { initialPolicy } from "../src/policy/policy-registry.js";
import { upsertPolicy } from "../src/policy/policy-store.js";

const FIXED_NOW = 1758300000000;
const WINDOW = { from: 0, to: FIXED_NOW };

function tmpWorkspace(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "rsi-e1-"));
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

function evoProp(id: string, targetModule: EvoTarget, rationale: string): EvoProposal {
  return { id, title: `t-${id}`, targetModule, action: "tune", currentValue: 0.5, expectedValue: 0.55, risk: "low", rationale, createdAt: 1 };
}

function evolveReport(proposals: EvoProposal[], acceptedIds: string[]): EvolveReport {
  return {
    proposals,
    validated: proposals.filter((p) => acceptedIds.includes(p.id)),
    rejected: proposals.filter((p) => !acceptedIds.includes(p.id)),
    rollbacks: [],
    auditLog: [],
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

function effect(delta: Record<string, number>): EffectRecord {
  return { proposalId: "x", beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 2, effect: "improved", delta };
}

const TRAJECTORY = { annotations: [], unannotatable: [], annotatedBy: "test", annotatedAt: 1 };

function historyRecord(
  proposalId: string,
  targetModule: EvoTarget,
  opts: { trajectory?: boolean; effect?: EffectRecord | null } = {},
): HistoryRecord {
  return {
    proposalId,
    title: "t",
    targetModule,
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: opts.effect ?? null,
    addedToQueueAt: null,
    appliedAt: null,
    verifiedAt: null,
    recordedAt: 1,
    ...(opts.trajectory ? { trajectory: TRAJECTORY } : {}),
  };
}

function seedHistory(ws: string, records: HistoryRecord[]): void {
  const store = new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json"));
  for (const r of records) store.record(r);
}

// ── A. candidate six-tuple assembly ─────────────────────────────────────────

describe("A — buildCandidates (six-tuple assembly, pure)", () => {
  it("A1: one row per candidate; accepted from validated/rejected; negative evidence retained", () => {
    const ws = tmpWorkspace();
    const a = evoProp("c1", "mem", "tune mem: +5%");
    const b = evoProp("c2", "cog", "tune cog: +3%");
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ evolve: evolveReport([a, b], ["c1"]) }),
      stamp: "a1",
      window: WINDOW,
      version: "v",
      includeCandidates: true,
    });
    expect(record.candidates).toHaveLength(2);
    expect(record.candidates![0]).toEqual({ component: "memory", hypothesis: "tune mem: +5%", accepted: true });
    // rejected candidate retained with accepted:false (negative evidence)
    expect(record.candidates![1]).toEqual({ component: "context-management", hypothesis: "tune cog: +3%", accepted: false });
  });

  it("A1b (v6.12): attaches a pre-registered prediction from the durable ledger", () => {
    const ws = tmpWorkspace();
    recordPrediction(ws, { proposalId: "c1", predictedTaskIds: ["task-1", "task-2"], now: 1 });
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ evolve: evolveReport([evoProp("c1", "mem", "tune mem: +5%")], ["c1"]) }),
      stamp: "a1b",
      window: WINDOW,
      version: "v",
      includeCandidates: true,
    });
    expect(record.candidates).toHaveLength(1);
    expect(record.candidates![0].prediction).toEqual({
      predictedTaskIds: ["task-1", "task-2"],
      backfilled: false,
      predictedAt: 1,
    });
  });

  it("A2: evolve === null ⇒ no candidates key", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({ workspace: ws, cycle: cycleResult(), stamp: "a2", window: WINDOW, version: "v", includeCandidates: true });
    expect("candidates" in record).toBe(false);
  });

  it("A3: evolve with empty proposals ⇒ no candidates key", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ evolve: evolveReport([], []) }),
      stamp: "a3",
      window: WINDOW,
      version: "v",
      includeCandidates: true,
    });
    expect("candidates" in record).toBe(false);
  });

  it("A4: diffRef present only with a lineage record; costDelta never present", () => {
    const ws = tmpWorkspace();
    seedHistory(ws, [historyRecord("c1", "mem", { trajectory: true })]);
    const a = evoProp("c1", "mem", "h1");
    const b = evoProp("c2", "cog", "h2");
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ evolve: evolveReport([a, b], ["c1", "c2"]) }),
      stamp: "a4",
      window: WINDOW,
      version: "v",
      includeCandidates: true,
    });
    expect(record.candidates![0].diffRef).toBe("rsi-history.json#c1");
    expect("diffRef" in record.candidates![1]).toBe(false);
    for (const c of record.candidates!) expect("costDelta" in c).toBe(false);
  });

  it("A5: scoreDelta — primary key ⇒ number; recorded without primary key ⇒ null + warning; no effect ⇒ omitted", () => {
    const ws = tmpWorkspace();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    seedHistory(ws, [
      historyRecord("c1", "mem", { effect: effect({ healthScore: 0.12 }) }), // number
      historyRecord("c2", "cog", { effect: effect({ latency: 3 }) }), // recorded, no primary key ⇒ null
      historyRecord("c3", "rl", { effect: null }), // no effect ⇒ omit
    ]);
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ evolve: evolveReport([evoProp("c1", "mem", "h1"), evoProp("c2", "cog", "h2"), evoProp("c3", "rl", "h3")], ["c1", "c2", "c3"]) }),
      stamp: "a5",
      window: WINDOW,
      version: "v",
      includeCandidates: true,
    });
    expect(record.candidates![0].scoreDelta).toBe(0.12);
    expect(record.candidates![1].scoreDelta).toBeNull();
    expect("scoreDelta" in record.candidates![2]).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("A6: candidates key absent when includeCandidates is false (default)", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult({ evolve: evolveReport([evoProp("c1", "mem", "h1")], ["c1"]) }),
      stamp: "a6",
      window: WINDOW,
      version: "v",
    });
    expect("candidates" in record).toBe(false);
  });
});

// ── B. flag layering ────────────────────────────────────────────────────────

describe("B — feature-flag layering", () => {
  it("B1: export-on + cand-off ⇒ no candidates key in the written record", async () => {
    const ws = tmpWorkspace();
    const cycle = cycleResult({ evolve: evolveReport([evoProp("c1", "mem", "h1")], ["c1"]) });
    const res = await exportCycleEvidence({ workspace: ws, cycle, stamp: "b1", now: () => FIXED_NOW });
    expect("candidates" in res.record).toBe(false);
    const onDisk = JSON.parse(fs.readFileSync(res.file!, "utf-8")) as Record<string, unknown>;
    expect("candidates" in onDisk).toBe(false);
  });

  it("B2: export-on + cand-on ⇒ candidates key present", async () => {
    const ws = tmpWorkspace();
    const cycle = cycleResult({ evolve: evolveReport([evoProp("c1", "mem", "h1")], ["c1"]) });
    const res = await exportCycleEvidence({ workspace: ws, cycle, stamp: "b2", now: () => FIXED_NOW, includeCandidates: true });
    expect(res.record.candidates).toHaveLength(1);
    const onDisk = JSON.parse(fs.readFileSync(res.file!, "utf-8")) as { candidates?: unknown[] };
    expect(onDisk.candidates).toHaveLength(1);
  });

  it("B3: RSIConfig.candidateEvidence defaults to false and is overridable", () => {
    const def = new RSILoop().config.candidateEvidence;
    const on = new RSILoop({ config: { candidateEvidence: true } }).config.candidateEvidence;
    expect(def).toBe(false);
    expect(on).toBe(true);
  });
});

// ── C. locks ────────────────────────────────────────────────────────────────

function fixtureInput(ws: string, includeCandidates: boolean) {
  const base = initialPolicy(1758290000000);
  upsertPolicy(ws, { ...base, id: "π:3f2a91c7d8e4b6a0", createdAt: 1758290000000, status: "adopted", evidence: null });
  appendAcceptanceCost(ws, { cardId: "card-1", cycles: 1, attempts: 1, wallClockMs: 300000, recordedAt: new Date(1758295000000).toISOString() });
  const applied = prop("a1b2c3d4");
  seedHistory(ws, [historyRecord("c0ffee01", "mem", { trajectory: true, effect: effect({ healthScore: 0.12 }) })]);
  const cycle = cycleResult({
    proposals: [applied],
    applied: [applied],
    evolve: evolveReport([evoProp("c0ffee01", "mem", "tune mem: +5% health"), evoProp("c0ffee02", "cog", "tune cog: +3% context")], ["c0ffee01"]),
  });
  return { workspace: ws, cycle, stamp: "1758300000", window: WINDOW, version: "6.0.0-rc.2", includeCandidates };
}

describe("C — locks (byte-lock + taxonomy whitelist)", () => {
  it("C1′: cand-off output deep-equals the rc.3 fixture (byte discipline)", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord(fixtureInput(ws, false));
    const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "rsi-cycle-minimal.json"), "utf-8")) as unknown;
    expect(record).toEqual(fixture);
  });

  it("C2′: cand-on output deep-equals the new candidates fixture", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord(fixtureInput(ws, true));
    const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "rsi-cycle-candidates.json"), "utf-8")) as unknown;
    expect(record).toEqual(fixture);
  });

  it("C3: taxonomy whitelist — guard rejects out-of-taxonomy; mapping targets are all whitelisted", () => {
    expect(isComponentTag("memory")).toBe(true);
    expect(isComponentTag("not-a-tag")).toBe(false);
    expect(isComponentTag(42)).toBe(false);
    for (const tag of Object.values(TARGET_TO_COMPONENT)) {
      expect(COMPONENT_TAGS).toContain(tag);
    }
    expect(SCORE_DELTA_PRIMARY_KEYS.length).toBeGreaterThan(0);
  });
});
