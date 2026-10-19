import { describe, it, expect } from "vitest";
import { ProposalGenerator } from "../src/evolution/proposal_generator";
import type { ImprovementReport, ModuleScore } from "../src/cortex/improvement_scorer";

function mod(name: string, potential: number, current = 0.4): ModuleScore {
  return {
    module: name,
    improvementPotential: potential,
    metricScores: { coverageScore: { current, potential: 1 - current, trend: "declining" } },
    trend: "declining",
    priority: 1,
  };
}

function report(modules: ModuleScore[]): ImprovementReport {
  return { modules, overallPotential: 1, recommendations: [], timestamp: 0 };
}

describe("proposal-contrast P2 — dual-axis nomination", () => {
  it("unconfigured ⇒ legacy single-track (no dimension stamped)", () => {
    const gen = new ProposalGenerator();
    const proposals = gen.generate(report([mod("mem", 0.6)]));
    expect(proposals).toHaveLength(1);
    expect(proposals[0]?.dimension).toBeUndefined();
  });

  it("T-AXIS: one weakness under two axes ⇒ two independent cards, never merged", () => {
    const gen = new ProposalGenerator({ dimensions: ["invariant", "domain"] });
    const proposals = gen.generate(report([mod("mem", 0.6)]));

    // Two cards for the same weakness — not one merged card.
    expect(proposals).toHaveLength(2);
    const byAxis = Object.fromEntries(proposals.map((p) => [p.dimension, p]));
    expect(Object.keys(byAxis).sort()).toEqual(["domain", "invariant"]);

    // Independent: distinct ids, each carrying exactly one axis.
    expect(byAxis.invariant?.id).not.toBe(byAxis.domain?.id);
    expect(byAxis.invariant?.targetModule).toBe("mem");
    expect(byAxis.domain?.targetModule).toBe("mem");

    // The axis is legible in the rationale of each card.
    expect(byAxis.invariant?.rationale).toContain("[axis:invariant]");
    expect(byAxis.domain?.rationale).toContain("[axis:domain]");
  });

  it("axis expansion is orthogonal to the module-selection limit", () => {
    // maxN caps MODULES (2 here); each selected module yields one card per axis.
    const gen = new ProposalGenerator({ maxN: 2, dimensions: ["invariant", "domain"] });
    const proposals = gen.generate(report([mod("mem", 0.9), mod("cog", 0.6), mod("rl", 0.3)]));
    expect(proposals).toHaveLength(4); // 2 modules × 2 axes
    const mem = proposals.filter((p) => p.targetModule === "mem");
    expect(mem.map((p) => p.dimension).sort()).toEqual(["domain", "invariant"]);
  });

  it("a single-axis config yields one stamped card per module", () => {
    const gen = new ProposalGenerator({ dimensions: ["invariant"] });
    const proposals = gen.generate(report([mod("mem", 0.6), mod("cog", 0.5)]));
    expect(proposals).toHaveLength(2);
    expect(proposals.every((p) => p.dimension === "invariant")).toBe(true);
  });
});
