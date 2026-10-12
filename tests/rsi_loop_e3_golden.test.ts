import { describe, it, expect } from "vitest";

import { RSILoop } from "../src/rsi_loop";
import { Observer } from "../src/observer";
import type { HealthSnapshot } from "../src/observer";
import type { AnalysisReport } from "../src/analyzer";
import type { EvoProposal, EvolveReport } from "../src/evolution/types";

// ── helpers ────────────────────────────────────────────────────────────────

/** Snapshot with three module-labeled metrics, each 0.5 → 3 "tune/medium" candidates. */
function snapshot(): HealthSnapshot {
  return {
    healthScore: 0.5,
    coverageScore: 0.5,
    performanceScore: 0.5,
    sourceLabels: { healthScore: "mem", coverageScore: "cog", performanceScore: "rl" },
  };
}

const ANALYSIS: AnalysisReport = { findings: [], summary: "n/a" };

/** Strip the non-deterministic id + wall-clock createdAt; round floats to 6 dp. */
function shape(report: EvolveReport): Array<Omit<EvoProposal, "id" | "createdAt">> {
  const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
  return report.proposals.map(({ id: _id, createdAt: _createdAt, ...rest }) => ({
    ...rest,
    currentValue: r6(rest.currentValue),
    expectedValue: r6(rest.expectedValue),
  }));
}

const EXP = Math.min(1, 0.5 + 0.5 * 0.15);

function golden() {
  const rationale = (target: string) =>
    `[${target}] ${target} has 50% improvement potential (stable trend). Action tune targets worst metrics with expected gain of +7.5%.`;
  return (["mem", "cog", "rl"] as const).map((target) => ({
    title: `tune ${target}`,
    targetModule: target,
    action: "tune" as const,
    currentValue: 0.5,
    expectedValue: Math.round(EXP * 1e6) / 1e6,
    risk: "medium" as const,
    rationale: rationale(target),
  }));
}

const gatesOf = (report: EvolveReport) =>
  report.auditLog[0]?.validationResult?.gates ?? [];

// ── A. OFF/OFF/OFF byte-lock: evolve output ≡ E2 OFF golden ────────────────

describe("RSILoop E3 — all flags off byte-lock", () => {
  it("evolve proposals (id-stripped) deep-equal the E2 OFF golden", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(shape(evolve)).toEqual(golden());
  });

  it("all E3 gates absent ⇒ gates exactly the v6.1.0 three, no E3 fields", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect("rejections" in evolve).toBe(false);
    const gates = gatesOf(evolve);
    expect(gates.map((g) => g.gate)).toEqual(["safety", "plausibility", "governance"]);
    for (const g of gates) {
      expect("degraded" in g).toBe(false);
      expect("segments" in g).toBe(false);
      expect("provisional" in g).toBe(false);
    }
  });
});

// ── B. four-state matrix (selectionGates × domainGuard) ─────────────────────

describe("RSILoop E3 — gate-face matrix", () => {
  it("selectionGates ON ⇒ three selection gates (degraded), no rejections", () => {
    const loop = new RSILoop({ observer: new Observer(), config: { selectionGates: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.proposals.length).toBe(3);
    expect(evolve.validated.length).toBe(3); // fail-open: nothing rejected
    expect("rejections" in evolve).toBe(false);
    expect(gatesOf(evolve).map((g) => g.gate)).toEqual([
      "noiseFloor",
      "shaping",
      "cost",
      "safety",
      "plausibility",
      "governance",
    ]);
  });

  it("domainGuard ON ⇒ single gate with three skipped-degraded segments", () => {
    const loop = new RSILoop({ observer: new Observer(), config: { domainGuard: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    const gates = gatesOf(evolve);
    expect(gates.map((g) => g.gate)).toEqual([
      "domainGuard",
      "safety",
      "plausibility",
      "governance",
    ]);
    expect(gates[0].segments?.map((s) => s.status)).toEqual([
      "skipped-degraded",
      "skipped-degraded",
      "skipped-degraded",
    ]);
    expect("rejections" in evolve).toBe(false);
  });

  it("both ON (+ leakage) ⇒ leakage → domainGuard → selection → safety…", () => {
    const loop = new RSILoop({
      observer: new Observer(),
      config: { leakageCritic: true, selectionGates: true, domainGuard: true },
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(gatesOf(evolve).map((g) => g.gate)).toEqual([
      "leakage",
      "domainGuard",
      "noiseFloor",
      "shaping",
      "cost",
      "safety",
      "plausibility",
      "governance",
    ]);
    expect(shape(evolve)).toEqual(golden()); // proposals themselves unchanged
  });
});

// ── C. E1 fixture lock (unchanged by E3) ────────────────────────────────────

describe("RSILoop E3 — E1 fixture lock", () => {
  it("E3 gates do not touch the E1 candidate-evidence six-tuple shape", () => {
    // The evolve report's E1 surface is unchanged: proposals carry no extra keys.
    const loop = new RSILoop({ observer: new Observer(), config: { selectionGates: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    for (const p of evolve.proposals) {
      expect(Object.keys(p).sort()).toEqual(
        ["action", "createdAt", "currentValue", "expectedValue", "id", "rationale", "risk", "targetModule", "title"].sort(),
      );
    }
  });
});
