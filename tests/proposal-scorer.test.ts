/**
 * claw-rsi v5.2.0 — ProposalScorer tests
 */

import { describe, it, expect } from "vitest";
import { ProposalScorer, REGRESSION_PENALTY } from "../src/proposal-scorer.js";
import type { EvoProposal } from "../src/evolution/types.js";

function makeProposal(overrides: Partial<EvoProposal> = {}): EvoProposal {
  return {
    id: "p1",
    title: "Test Proposal",
    targetModule: "mem",
    action: "tune",
    currentValue: 0.5,
    expectedValue: 0.8,
    risk: "low",
    rationale: "test",
    createdAt: Date.now(),
    ...overrides,
  };
}

describe("ProposalScorer", () => {
  const scorer = new ProposalScorer();

  describe("score", () => {
    it("returns values in 0-1 range", () => {
      const score = scorer.score(makeProposal());
      expect(score.impact).toBeGreaterThanOrEqual(0);
      expect(score.impact).toBeLessThanOrEqual(1);
      expect(score.effort).toBeGreaterThanOrEqual(0);
      expect(score.effort).toBeLessThanOrEqual(1);
      expect(score.risk).toBeGreaterThanOrEqual(0);
      expect(score.risk).toBeLessThanOrEqual(1);
    });

    it("calculates higher impact for larger gap", () => {
      const small = scorer.score(makeProposal({ currentValue: 0.7, expectedValue: 0.8 }));
      const large = scorer.score(makeProposal({ currentValue: 0.1, expectedValue: 0.9 }));
      expect(large.impact).toBeGreaterThan(small.impact);
    });

    it("assigns effort based on action", () => {
      const tune = scorer.score(makeProposal({ action: "tune" }));
      const replace = scorer.score(makeProposal({ action: "replace" }));
      expect(tune.effort).toBeGreaterThan(replace.effort);
    });

    it("assigns risk based on EvoRisk", () => {
      const low = scorer.score(makeProposal({ risk: "low" }));
      const high = scorer.score(makeProposal({ risk: "high" }));
      expect(low.risk).toBeGreaterThan(high.risk);
    });

    it("calculates score = impact × effort × risk", () => {
      const score = scorer.score(makeProposal());
      expect(score.score).toBeCloseTo(score.impact * score.effort * score.risk, 3);
    });
  });

  describe("rank", () => {
    it("sorts by score descending", () => {
      const proposals = [
        makeProposal({ id: "p1", currentValue: 0.7, expectedValue: 0.8 }), // small gap
        makeProposal({ id: "p2", currentValue: 0.1, expectedValue: 0.9 }), // large gap
      ];
      const ranked = scorer.rank(proposals);
      expect(ranked[0].proposalId).toBe("p2");
    });
  });

  describe("missing moduleMetrics", () => {
    it("still produces scores", () => {
      const score = scorer.score(makeProposal());
      expect(score.proposalId).toBe("p1");
      expect(score.score).toBeGreaterThan(0);
    });
  });

  // v5.6.0（裁决 #1）— 开放 regressionPenaltyIds 签名 + REGRESSION_PENALTY，不接线
  describe("regressionPenaltyIds (v5.6.0)", () => {
    it("leaves score unchanged when penalty set is absent", () => {
      const score = scorer.score(makeProposal());
      expect(score.score).toBeCloseTo(score.impact * score.effort * score.risk, 3);
    });

    it("halves score when proposal id is in the penalty set", () => {
      // 0.4 impact × 0.9 effort × 0.9 risk = 0.324（半格整）；×0.5 = 0.162 无 round 误差
      const proposal = makeProposal({ currentValue: 0.5, expectedValue: 0.9 });
      const base = scorer.score(proposal);
      const penalized = scorer.score(proposal, undefined, new Set(["p1"]));
      expect(base.score).toBe(0.324);
      expect(penalized.score).toBe(base.score * REGRESSION_PENALTY);
      expect(REGRESSION_PENALTY).toBe(0.5);
    });

    it("ignores proposals not in the penalty set", () => {
      const proposal = makeProposal();
      const base = scorer.score(proposal);
      const untouched = scorer.score(proposal, undefined, new Set(["other-id"]));
      expect(untouched.score).toBe(base.score);
    });

    it("rank passes the penalty set through", () => {
      const proposals = [
        makeProposal({ id: "p1", currentValue: 0.1, expectedValue: 0.9 }),
        makeProposal({ id: "p2", currentValue: 0.1, expectedValue: 0.9 }),
      ];
      const ranked = scorer.rank(proposals, undefined, new Set(["p2"]));
      expect(ranked[0].proposalId).toBe("p1"); // p2 减半后落到 p1 之后
    });
  });
});
