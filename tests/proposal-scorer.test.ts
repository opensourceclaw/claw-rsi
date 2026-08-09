/**
 * claw-rsi v5.2.0 — ProposalScorer tests
 */

import { describe, it, expect } from "vitest";
import { ProposalScorer } from "../src/proposal-scorer.js";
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
});
