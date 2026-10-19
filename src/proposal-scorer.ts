/**
 * claw-rsi v5.2.0 — ProposalScorer
 * Scores and ranks proposals by impact × effort × risk.
 */

import type { EvoProposal, EvoAction, EvoRisk, ProposalForm } from "./evolution/types.js";
import type { ModuleMetrics, ImprovementReport } from "./cortex/improvement_scorer.js";

export interface ProposalScore {
  proposalId: string;
  impact: number;
  effort: number;
  risk: number;
  /**
   * probe-contrast P4 — standing cost of the delivery form (higher = costlier).
   * `FORM_COST_NEUTRAL` (0) when the proposal declares no form ⇒ legacy score.
   */
  formCost: number;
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

/**
 * probe-contrast P4 — standing cost by delivery form; higher = costlier. An
 * always-on prose directive pays on every turn, so it is the costliest; an
 * on-demand form pays only when triggered. Equal expected gain therefore favours
 * the cheaper (on-demand) form.
 */
export const FORM_COST_MAP: Record<ProposalForm, number> = {
  "always-on-prose": 0.8,
  skill: 0.5,
  script: 0.3,
  subagent: 0.2,
  "plugin-hook": 0.1,
};

/** probe-contrast P4 — no declared form ⇒ neutral cost (legacy scores unchanged). */
export const FORM_COST_NEUTRAL = 0;

/**
 * v5.6.0（裁决 #1）— 有窗口回归历史的提案质量减半。零调用点：仅开放签名不接线，
 * 左链（EffectTracker precisionRegressed）→ 右链（ProposalScorer）折算属架构问题，
 * 另立 v5.7.x 评估（设计 §3.6）。
 */
export const REGRESSION_PENALTY = 0.5;

export class ProposalScorer {
  score(
    proposal: EvoProposal,
    moduleMetrics?: ModuleMetrics | ImprovementReport,
    regressionPenaltyIds?: ReadonlySet<string>,
  ): ProposalScore {
    const impact = this.calcImpact(proposal);
    const effort = this.calcEffort(proposal);
    const risk = this.calcRisk(proposal);
    const formCost = this.calcFormCost(proposal);
    const penalty = regressionPenaltyIds?.has(proposal.id) ? REGRESSION_PENALTY : 1;
    return {
      proposalId: proposal.id,
      impact,
      effort,
      risk,
      formCost,
      score: Math.round(impact * effort * risk * (1 - formCost) * penalty * 1000) / 1000,
    };
  }

  rank(
    proposals: EvoProposal[],
    moduleMetrics?: ModuleMetrics | ImprovementReport,
    regressionPenaltyIds?: ReadonlySet<string>,
  ): ProposalScore[] {
    const scores = proposals.map(p => this.score(p, moduleMetrics, regressionPenaltyIds));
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

  private calcFormCost(proposal: EvoProposal): number {
    if (proposal.form === undefined) return FORM_COST_NEUTRAL;
    return FORM_COST_MAP[proposal.form] ?? FORM_COST_NEUTRAL;
  }
}
