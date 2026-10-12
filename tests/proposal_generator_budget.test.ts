import { describe, it, expect } from "vitest";
import {
  ProposalGenerator,
  annealingBudget,
  isStagnant,
  EDIT_BUDGET_B_MAX,
  EDIT_BUDGET_B_MIN,
  EDIT_BUDGET_HORIZON,
  STAGNATION_WINDOW_W,
  STAGNATION_DELTA,
} from "../src/evolution/proposal_generator";
import type { ImprovementReport, ModuleScore } from "../src/cortex/improvement_scorer";
import type { EvoProposal, EvoTarget } from "../src/evolution/types";

// ── helpers ────────────────────────────────────────────────────────────────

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

/** Strip the non-deterministic id + wall-clock createdAt; round floats for compare. */
function strip(proposals: EvoProposal[]): Array<Omit<EvoProposal, "id" | "createdAt">> {
  const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
  return proposals.map(({ id: _id, createdAt: _createdAt, ...rest }) => ({
    ...rest,
    currentValue: r6(rest.currentValue),
    expectedValue: r6(rest.expectedValue),
  }));
}

const FIVE = report([mod("mem", 0.9), mod("rl", 0.7), mod("cog", 0.6), mod("harness", 0.4), mod("rl2", 0.3)]);

// ── A. annealing curve (acceptance judgment 1) ──────────────────────────────

describe("annealingBudget — cosine b_max → b_min", () => {
  it("b(0)=b_max and b(T)=b_min", () => {
    expect(annealingBudget(0)).toBe(EDIT_BUDGET_B_MAX);
    expect(annealingBudget(EDIT_BUDGET_HORIZON)).toBeCloseTo(EDIT_BUDGET_B_MIN, 10);
  });

  it("is monotone non-increasing over [0, T] and held at b_min past T", () => {
    let prev = Infinity;
    for (let t = 0; t <= EDIT_BUDGET_HORIZON; t++) {
      const b = annealingBudget(t);
      expect(b).toBeLessThanOrEqual(prev + 1e-12);
      prev = b;
    }
    // terminal ≤ b_min (judgment 1) and held past the horizon
    expect(annealingBudget(EDIT_BUDGET_HORIZON)).toBeLessThanOrEqual(EDIT_BUDGET_B_MIN + 1e-12);
    expect(annealingBudget(EDIT_BUDGET_HORIZON + 7)).toBeCloseTo(EDIT_BUDGET_B_MIN, 10);
    expect(annealingBudget(-3)).toBe(EDIT_BUDGET_B_MAX); // clamp below 0
  });
});

// ── B. stagnation predicate (ruling R3) ─────────────────────────────────────

describe("isStagnant", () => {
  it("insufficient data (< w) ⇒ false (never guess)", () => {
    expect(isStagnant([0, 0])).toBe(false);
    expect(isStagnant([])).toBe(false);
  });

  it("all last-w progress ≤ δ ⇒ true", () => {
    expect(isStagnant([0.5, 0.01, 0.0, 0.005])).toBe(true);
  });

  it("any last-w progress > δ ⇒ false", () => {
    expect(isStagnant([0.01, 0.2, 0.0])).toBe(false);
  });

  it("only the last w values count", () => {
    expect(isStagnant([0.9, 0.0, 0.0, 0.0])).toBe(true); // 0.9 is outside the window
  });
});

// ── C. budget caps proposal count (ruling R2: min(maxN, floor(b_t))) ────────

describe("ProposalGenerator — annealed budget cap", () => {
  it("disabled ⇒ exactly the v6.1.0 maxN path", () => {
    const gen = new ProposalGenerator();
    expect(gen.generate(FIVE).length).toBe(3);
    expect(gen.generate(FIVE, undefined, undefined, { roundIndex: 0 }).length).toBe(3);
  });

  it("enabled at t=0 ⇒ b_max (still capped by maxN)", () => {
    const gen = new ProposalGenerator({ budget: { enabled: true } });
    expect(gen.generate(FIVE, undefined, undefined, { roundIndex: 0 }).length).toBe(3);
  });

  it("enabled near the horizon ⇒ b_min", () => {
    const gen = new ProposalGenerator({ budget: { enabled: true } });
    expect(gen.generate(FIVE, undefined, undefined, { roundIndex: EDIT_BUDGET_HORIZON }).length).toBe(
      EDIT_BUDGET_B_MIN,
    );
  });

  it("never relaxes maxN when b_t > maxN", () => {
    const gen = new ProposalGenerator({ maxN: 2, budget: { enabled: true, bMax: 10 } });
    expect(gen.generate(FIVE, undefined, undefined, { roundIndex: 0 }).length).toBe(2);
  });
});

// ── D. OFF-state byte-lock (global discipline: OFF = v6.1.0) ────────────────

describe("ProposalGenerator — OFF-state byte equivalence", () => {
  it("budget-configured-but-disabled equals the plain generator (id-stripped)", () => {
    const plain = new ProposalGenerator();
    const off = new ProposalGenerator({ budget: { enabled: false, bMax: 99 } });
    expect(strip(off.generate(FIVE))).toEqual(strip(plain.generate(FIVE)));
  });

  it("matches the v6.1.0 golden structure (id-stripped)", () => {
    const gen = new ProposalGenerator();
    const proposals = gen.generate(report([mod("mem", 0.6)]));
    expect(strip(proposals)).toEqual([
      {
        title: "replace mem",
        targetModule: "mem" as EvoTarget,
        action: "replace",
        currentValue: 0.4,
        expectedValue: 0.49,
        risk: "high",
        rationale:
          "[mem] mem has 60% improvement potential (declining trend). Action replace targets worst metrics with expected gain of +9.0%.",
      },
    ]);
    expect(proposals[0]?.expectedValue).toBeCloseTo(0.49, 10);
  });
});

// ── E. stagnation reserve (acceptance judgment 3 + correction A1) ───────────

describe("ProposalGenerator — stagnation reserve (A1: selection-face only)", () => {
  const gen = new ProposalGenerator({ maxN: 5, budget: { enabled: true, bMax: 10, exploreReserve: 0.2 } });
  // explored everything but rl ⇒ only rl is unexplored
  const explored: EvoTarget[] = ["mem", "cog", "harness", "protocol"];
  const stagnant = [0, 0, 0];
  const progressing = [0.5, 0.5, 0.5];

  it("stagnant ⇒ unexplored-target candidate is prioritised into a reserved slot", () => {
    const proposals = gen.generate(FIVE, undefined, undefined, {
      roundIndex: 0,
      recentProgress: stagnant,
      exploredTargets: explored,
    });
    expect(proposals[0]?.targetModule).toBe("rl"); // jumped ahead of mem/cog
  });

  it("not stagnant ⇒ natural priority order preserved", () => {
    const proposals = gen.generate(FIVE, undefined, undefined, {
      roundIndex: 0,
      recentProgress: progressing,
      exploredTargets: explored,
    });
    expect(proposals[0]?.targetModule).toBe("mem");
  });

  it("no natural candidate for an unexplored target ⇒ reserved slots forgone (no synthesis)", () => {
    // explored = everything but rl; candidates contain no rl-targeting module
    const noRl = report([mod("mem", 0.9), mod("cog", 0.6)]);
    const proposals = gen.generate(noRl, undefined, undefined, {
      roundIndex: 0,
      recentProgress: stagnant,
      exploredTargets: explored,
    });
    // reserve = floor(10 * 0.2) = 2 slots are forgone ⇒ only the 2 natural candidates
    expect(proposals.length).toBe(2);
    expect(proposals.some((p) => p.targetModule === "rl")).toBe(false);
  });

  it("insufficient progress history ⇒ no reserve (not stagnant)", () => {
    const proposals = gen.generate(FIVE, undefined, undefined, {
      roundIndex: 0,
      recentProgress: [0, 0], // < w
      exploredTargets: explored,
    });
    expect(proposals[0]?.targetModule).toBe("mem");
  });

  it("no history source (exploredTargets undefined) ⇒ no reserve", () => {
    const proposals = gen.generate(FIVE, undefined, undefined, { roundIndex: 0, recentProgress: stagnant });
    expect(proposals[0]?.targetModule).toBe("mem");
  });
});

// ── F. constants are the documented conservative defaults ───────────────────

describe("budget constants", () => {
  it("exposes the centralized conservative defaults", () => {
    expect(EDIT_BUDGET_B_MAX).toBe(3);
    expect(EDIT_BUDGET_B_MIN).toBe(1);
    expect(EDIT_BUDGET_HORIZON).toBe(20);
    expect(STAGNATION_WINDOW_W).toBe(3);
    expect(STAGNATION_DELTA).toBe(0.02);
  });
});
