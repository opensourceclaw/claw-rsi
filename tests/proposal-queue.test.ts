/**
 * claw-rsi v5.2.0 — ProposalQueue tests
 */

import { describe, it, expect } from "vitest";
import { ProposalQueue } from "../src/proposal-queue.js";
import type { ProposalScore } from "../src/proposal-scorer.js";
import type { EvoProposal } from "../src/evolution/types.js";
import type { EffectRecord } from "../src/effect-tracker.js";

function makeProposal(id: string): EvoProposal {
  return {
    id, title: `Proposal ${id}`, targetModule: "mem", action: "tune",
    currentValue: 0.5, expectedValue: 0.8, risk: "low",
    rationale: "test", createdAt: Date.now(),
  };
}

function makeScore(proposalId: string, score: number): ProposalScore {
  return { proposalId, impact: 0.5, effort: 0.9, risk: 0.9, score };
}

function makeEffect(proposalId: string): EffectRecord {
  return {
    proposalId,
    beforeMetrics: { a: 0.5 },
    afterMetrics: { a: 0.6 },
    appliedAt: Date.now(),
    measuredAt: Date.now(),
    effect: "improved",
    delta: { a: 0.1 },
  };
}

describe("ProposalQueue", () => {
  let queue: ProposalQueue;

  beforeEach(() => {
    queue = new ProposalQueue();
  });

  describe("add/next", () => {
    it("next returns highest scored approved", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.3));
      queue.add(makeProposal("p2"), makeScore("p2", 0.8));
      queue.approve("p1");
      queue.approve("p2");
      const next = queue.next();
      expect(next!.proposal.id).toBe("p2");
    });

    it("next returns null for empty", () => {
      expect(queue.next()).toBeNull();
    });
  });

  describe("status transitions", () => {
    it("approve transitions to approved", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.5));
      queue.approve("p1");
      expect(queue.getAll("approved").length).toBe(1);
    });

    it("reject with reason", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.5));
      queue.reject("p1", "too risky");
      const entry = queue.getAll("rejected")[0];
      expect(entry.reason).toBe("too risky");
    });

    it("markApplied transitions", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.5));
      queue.markApplied("p1");
      expect(queue.getAll("applied").length).toBe(1);
    });

    it("markVerified transitions", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.5));
      queue.markVerified("p1", makeEffect("p1"));
      expect(queue.getAll("verified").length).toBe(1);
    });

    it("markRolledBack transitions", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.5));
      queue.markRolledBack("p1");
      expect(queue.getAll("rolled_back").length).toBe(1);
    });
  });

  describe("getAll filter", () => {
    it("filters by status", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.5));
      queue.add(makeProposal("p2"), makeScore("p2", 0.5));
      queue.approve("p1");
      expect(queue.getAll("approved").length).toBe(1);
      expect(queue.getAll("pending").length).toBe(1);
    });
  });

  describe("size", () => {
    it("returns entry count", () => {
      queue.add(makeProposal("p1"), makeScore("p1", 0.5));
      queue.add(makeProposal("p2"), makeScore("p2", 0.5));
      expect(queue.size).toBe(2);
    });
  });
});
