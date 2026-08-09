/**
 * claw-rsi v5.2.0 — ProposalQueue
 * Manages proposal lifecycle from pending through applied/verified/rejected/rolled_back.
 */

import type { EvoProposal } from "./evolution/types.js";
import type { ProposalScore } from "./proposal-scorer.js";
import type { EffectRecord } from "./effect-tracker.js";

export type ProposalStatus =
  | "pending"
  | "approved"
  | "applied"
  | "verified"
  | "rejected"
  | "rolled_back";

export interface QueueEntry {
  proposal: EvoProposal;
  score: ProposalScore;
  status: ProposalStatus;
  addedAt: number;
  statusChangedAt: number;
  reason?: string;
}

export class ProposalQueue {
  private entries: QueueEntry[] = [];

  add(proposal: EvoProposal, score: ProposalScore): void {
    const now = Date.now();
    this.entries.push({
      proposal,
      score,
      status: "pending",
      addedAt: now,
      statusChangedAt: now,
    });
  }

  next(): QueueEntry | null {
    const approved = this.entries
      .filter(e => e.status === "approved")
      .sort((a, b) => b.score.score - a.score.score);
    return approved[0] ?? null;
  }

  approve(proposalId: string): void {
    this.transition(proposalId, "approved");
  }

  reject(proposalId: string, reason: string): void {
    this.transition(proposalId, "rejected", reason);
  }

  markApplied(proposalId: string): void {
    this.transition(proposalId, "applied");
  }

  markVerified(proposalId: string, _effect: EffectRecord): void {
    this.transition(proposalId, "verified");
  }

  markRolledBack(proposalId: string): void {
    this.transition(proposalId, "rolled_back");
  }

  getAll(status?: ProposalStatus): QueueEntry[] {
    if (status) {
      return this.entries.filter(e => e.status === status);
    }
    return [...this.entries];
  }

  get size(): number {
    return this.entries.length;
  }

  private transition(proposalId: string, status: ProposalStatus, reason?: string): void {
    const entry = this.entries.find(e => e.proposal.id === proposalId);
    if (entry) {
      entry.status = status;
      entry.statusChangedAt = Date.now();
      if (reason !== undefined) {
        entry.reason = reason;
      }
    }
  }
}
