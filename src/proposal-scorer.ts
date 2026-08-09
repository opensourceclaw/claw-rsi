/**
 * claw-rsi v5.2.0 — ProposalScorer
 * Scores and ranks proposals by impact × effort × risk.
 */

import type { EvoProposal, EvoAction, EvoRisk } from "./evolution/types.js";
import type { ModuleMetrics, ImprovementReport } from "./cortex/improvement_scorer.js";

export interface ProposalScore {
  proposalId: string;
  impact: number;
  effort: number;
  risk: number;
  score: number;
}

const EFFORT_MAP: Record<EvoAction, number> = {
  tune: 0.9,
  add: 0.6,
  remove: 0.5,
  replace: 0.3,
  disable: 0.7,
};

const RISK_MAP: Record<EvoRisk, number> = {
  low: 0.9,
  medium: 0.5,
  high: 0.2,
};

export class ProposalScorer {
  score(proposal: EvoProposal, moduleMetrics?: ModuleMetrics | ImprovementReport): ProposalScore {
    const impact = this.calcImpact(proposal);
    const effort = this.calcEffort(proposal);
    const risk = this.calcRisk(proposal);
    return {
      proposalId: proposal.id,
      impact,
      effort,
      risk,
      score: Math.round(impact * effort * risk * 1000) / 1000,
    };
  }

  rank(proposals: EvoProposal[], moduleMetrics?: ModuleMetrics | ImprovementReport): ProposalScore[] {
    const scores = proposals.map(p => this.score(p, moduleMetrics));
    scores.sort((a, b) => b.score - a.score);
    return scores;
  }

  private calcImpact(proposal: EvoProposal): number {
    const gap = Math.abs(proposal.expectedValue - proposal.currentValue);
    const maxVal = Math.max(Math.abs(proposal.currentValue), 1);
    return Math.min(1, Math.max(0, gap / maxVal));
  }

  private calcEffort(proposal: EvoProposal): number {
    return EFFORT_MAP[proposal.action] ?? 0.5;
  }

  private calcRisk(proposal: EvoProposal): number {
    return RISK_MAP[proposal.risk] ?? 0.5;
  }
}
