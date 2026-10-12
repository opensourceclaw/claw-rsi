/**
 * claw-rsi v6.4.0 E4 — structure pruning, loop + export integration (design §7).
 *
 * A: flag gating — structuralPruning ON attaches suggestions to the evolve
 *    report; OFF omits the key (byte discipline); no HistoryStore ⇒ no source.
 * B: explore-first suppression (ruling R3) — the E2 exploration-reserve set.
 * C: export plane — CycleRecord.pruningSuggestions gated like `rejections`.
 *
 * Report-only: no deletion path exists (GAI read-only).
 */

import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import { RSILoop } from "../src/rsi_loop.js";
import { Observer } from "../src/observer.js";
import type { HealthSnapshot } from "../src/observer.js";
import type { AnalysisReport } from "../src/analyzer.js";
import type { RSICycleResult } from "../src/rsi_loop.js";
import type { EvoTarget, EvolveReport, PruningSuggestion } from "../src/evolution/types.js";
import { HistoryStore, type HistoryRecord } from "../src/history-store.js";
import type { EffectRecord } from "../src/effect-tracker.js";
import { buildCycleRecord } from "../src/interop/cycle-evidence.js";

// ── helpers ────────────────────────────────────────────────────────────────

function snapshot(): HealthSnapshot {
  return {
    healthScore: 0.5,
    coverageScore: 0.5,
    performanceScore: 0.5,
    sourceLabels: { healthScore: "mem", coverageScore: "cog", performanceScore: "rl" },
  };
}

const ANALYSIS: AnalysisReport = { findings: [], summary: "n/a" };

function tmpWorkspace(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "rsi-e4-"));
}

function effect(delta: Record<string, number>, label: EffectRecord["effect"] = "neutral"): EffectRecord {
  return { proposalId: "x", beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 2, effect: label, delta };
}

function historyRecord(proposalId: string, targetModule: EvoTarget, eff: EffectRecord | null): HistoryRecord {
  return {
    proposalId,
    title: "t",
    targetModule,
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: eff,
    addedToQueueAt: null,
    appliedAt: null,
    verifiedAt: null,
    recordedAt: 1,
  };
}

function storeWith(records: HistoryRecord[]): HistoryStore {
  const store = new HistoryStore(path.join(tmpWorkspace(), ".devclaw", "rsi-history.json"));
  for (const r of records) store.record(r);
  return store;
}

const noGain = (id: string, target: EvoTarget) => historyRecord(id, target, effect({ healthScore: -0.01 }));

// ── A. flag gating ──────────────────────────────────────────────────────────

describe("E4 — loop flag gating", () => {
  it("A1: structuralPruning ON ⇒ suggestions attached to the evolve report", () => {
    const historyStore = storeWith([noGain("m1", "mem"), noGain("m2", "mem"), noGain("m3", "mem")]);
    const loop = new RSILoop({ observer: new Observer(), historyStore, config: { structuralPruning: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.pruningSuggestions).toHaveLength(1);
    expect(evolve.pruningSuggestions![0].target).toBe("mem");
    expect(evolve.pruningSuggestions![0].evidenceRefs).toEqual(["m1", "m2", "m3"]);
  });

  it("A2: structuralPruning OFF (default) ⇒ key absent", () => {
    const historyStore = storeWith([noGain("m1", "mem"), noGain("m2", "mem"), noGain("m3", "mem")]);
    const loop = new RSILoop({ observer: new Observer(), historyStore });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect("pruningSuggestions" in evolve).toBe(false);
  });

  it("A3: ON but no HistoryStore ⇒ no source ⇒ key absent", () => {
    const loop = new RSILoop({ observer: new Observer(), config: { structuralPruning: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect("pruningSuggestions" in evolve).toBe(false);
  });

  it("A4: ON with empty history ⇒ no suggestions ⇒ key absent", () => {
    const loop = new RSILoop({ observer: new Observer(), historyStore: storeWith([]), config: { structuralPruning: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect("pruningSuggestions" in evolve).toBe(false);
  });

  it("A5: default flag is false and overridable", () => {
    expect(new RSILoop().config.structuralPruning).toBe(false);
    expect(new RSILoop({ config: { structuralPruning: true } }).config.structuralPruning).toBe(true);
  });
});

// ── B. explore-first suppression (ruling R3) ────────────────────────────────

describe("E4 — explore-reserve set", () => {
  it("B1: stagnant history ⇒ unexplored targets are the reserve set", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const records = [noGain("m1", "mem"), noGain("m2", "mem"), noGain("m3", "mem")];
    const reserve = loop._exploreReserveSet(records);
    expect([...reserve].sort()).toEqual(["cog", "harness", "protocol", "rl"]);
    expect(reserve.has("mem")).toBe(false); // explored ⇒ not reserved
  });

  it("B2: non-stagnant progress ⇒ empty reserve set", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const improving = (id: string) => historyRecord(id, "mem", effect({ healthScore: 0.5 }, "improved"));
    const reserve = loop._exploreReserveSet([improving("m1"), improving("m2"), improving("m3")]);
    expect(reserve.size).toBe(0);
  });

  it("B3: a suppressed (unexplored, zero-record) target is never suggested", () => {
    // Only mem has records; the other targets have none, so they cannot be
    // prune candidates — the reserve set keeps them out explicitly (R3/R7).
    const historyStore = storeWith([noGain("m1", "mem"), noGain("m2", "mem"), noGain("m3", "mem")]);
    const loop = new RSILoop({ observer: new Observer(), historyStore, config: { structuralPruning: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.pruningSuggestions!.map((s) => s.target)).toEqual(["mem"]);
  });
});

// ── C. export plane ─────────────────────────────────────────────────────────

const FIXED_NOW = 1758300000000;
const WINDOW = { from: 0, to: FIXED_NOW };

const SUGGESTION: PruningSuggestion = {
  target: "mem",
  component: "memory",
  window: { sampleCount: 3, minSamples: 3, windowSize: 10 },
  evidenceRefs: ["m1", "m2", "m3"],
  gainSummary: { improvedCount: 0, maxPrimaryDelta: -0.01 },
};

function evolveReport(pruningSuggestions?: PruningSuggestion[]): EvolveReport {
  return {
    proposals: [],
    validated: [],
    rejected: [],
    rollbacks: [],
    auditLog: [],
    ...(pruningSuggestions !== undefined ? { pruningSuggestions } : {}),
  };
}

function cycleResult(evolve: EvolveReport | null): RSICycleResult {
  return {
    success: true,
    stageFailed: null,
    snapshot: null,
    analysis: null,
    proposals: [],
    applied: [],
    rejected: [],
    evolve,
    message: "test",
  };
}

describe("E4 — CycleRecord export plane", () => {
  it("C1: includeCandidates + suggestions ⇒ key present", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult(evolveReport([SUGGESTION])),
      stamp: "e4c1",
      window: WINDOW,
      version: "v",
      includeCandidates: true,
    });
    expect(record.pruningSuggestions).toEqual([SUGGESTION]);
  });

  it("C2: includeCandidates but no suggestions ⇒ key omitted", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult(evolveReport()),
      stamp: "e4c2",
      window: WINDOW,
      version: "v",
      includeCandidates: true,
    });
    expect("pruningSuggestions" in record).toBe(false);
  });

  it("C3: suggestions present but includeCandidates false ⇒ key omitted (same gate as rejections)", () => {
    const ws = tmpWorkspace();
    const record = buildCycleRecord({
      workspace: ws,
      cycle: cycleResult(evolveReport([SUGGESTION])),
      stamp: "e4c3",
      window: WINDOW,
      version: "v",
    });
    expect("pruningSuggestions" in record).toBe(false);
  });
});
