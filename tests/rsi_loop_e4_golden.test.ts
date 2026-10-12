/**
 * claw-rsi v6.4.0 E4 — byte-lock (design §3, ruling R5).
 *
 * OFF/OFF ⇒ the evolve output (id-stripped) deep-equals the E3 OFF golden and
 * carries no E4 additive key; `gates[]` is exactly the v6.1.0 three. E4 is a
 * report-plane capability — it never touches `gates[]`/the candidate pipeline.
 */

import { describe, it, expect } from "vitest";

import { RSILoop } from "../src/rsi_loop";
import { Observer } from "../src/observer";
import type { HealthSnapshot } from "../src/observer";
import type { AnalysisReport } from "../src/analyzer";
import type { EvoProposal, EvolveReport } from "../src/evolution/types";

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

const gatesOf = (report: EvolveReport) => report.auditLog[0]?.validationResult?.gates ?? [];

describe("RSILoop E4 — OFF byte-lock", () => {
  it("evolve proposals (id-stripped) deep-equal the E3 OFF golden", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(shape(evolve)).toEqual(golden());
  });

  it("structuralPruning off ⇒ no E4 additive key; gates exactly the v6.1.0 three", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect("pruningSuggestions" in evolve).toBe(false);
    expect(gatesOf(evolve).map((g) => g.gate)).toEqual(["safety", "plausibility", "governance"]);
  });

  it("structuralPruning on but no history ⇒ still no E4 key (empty ⇒ omitted)", () => {
    const loop = new RSILoop({ observer: new Observer(), config: { structuralPruning: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect("pruningSuggestions" in evolve).toBe(false);
    expect(gatesOf(evolve).map((g) => g.gate)).toEqual(["safety", "plausibility", "governance"]);
    expect(shape(evolve)).toEqual(golden());
  });
});
