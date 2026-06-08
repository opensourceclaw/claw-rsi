/**
 * ProposalGenerator — Transforms improvement scores into EvoProposal[].
 *
 * Pure-logic module (no external deps). Accepts ImprovementReport +
 * AnalysisReport + optional HealthSnapshot and produces ranked EvoProposals.
 */

import type { ImprovementReport, ModuleScore } from "../cortex/improvement_scorer";
import type { AnalysisReport } from "../analyzer";
import type { HealthSnapshot } from "../observer";
import type { EvoProposal, EvoTarget, EvoAction, EvoRisk } from "./types.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProposalGeneratorConfig {
  /** Maximum proposals to generate (default 3). */
  maxN?: number;
  /** Factor applied to expected improvement (default 0.15). */
  improvementFactor?: number;
  /** Minimum improvement potential to trigger a proposal (default 0.05). */
  minPotential?: number;
  /** Per-module action preference. Keys are EvoTarget values. */
  actionMap?: Partial<Record<EvoTarget, EvoAction>>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Module name to EvoTarget mapping. */
function moduleToTarget(name: string): EvoTarget {
  const lower = name.toLowerCase();
  if (lower === "mem") return "mem";
  if (lower === "cog") return "cog";
  if (lower === "rl") return "rl";
  return "harness";
}

/** Derive EvoRisk from improvement gap. */
function gapToRisk(gap: number): EvoRisk {
  if (gap > 0.5) return "high";
  if (gap > 0.25) return "medium";
  return "low";
}

/** Pick an action based on gap size. */
function gapToAction(gap: number, override?: EvoAction): EvoAction {
  if (override) return override;
  if (gap > 0.5) return "replace";
  if (gap > 0.25) return "tune";
  return "tune";
}

function shortId(): string {
  return Math.random().toString(16).slice(2, 14);
}

// ---------------------------------------------------------------------------
// ProposalGenerator
// ---------------------------------------------------------------------------

export class ProposalGenerator {
  private _config: Required<ProposalGeneratorConfig>;

  constructor(config?: ProposalGeneratorConfig) {
    this._config = {
      maxN: config?.maxN ?? 3,
      improvementFactor: config?.improvementFactor ?? 0.15,
      minPotential: config?.minPotential ?? 0.05,
      actionMap: config?.actionMap ?? {},
    };
  }

  /**
   * Generate EvoProposals from improvement and analysis reports.
   */
  generate(
    improvement: ImprovementReport,
    _analysis?: AnalysisReport,
    _snapshot?: HealthSnapshot,
  ): EvoProposal[] {
    const candidates = improvement.modules.filter(
      (m) => m.improvementPotential >= this._config.minPotential,
    );

    if (candidates.length === 0) return [];

    const proposals: EvoProposal[] = [];
    const now = Date.now();

    for (let i = 0; i < Math.min(candidates.length, this._config.maxN); i++) {
      const mod: ModuleScore = candidates[i];
      const target: EvoTarget = moduleToTarget(mod.module);
      const gap = mod.improvementPotential;
      const action = gapToAction(gap, this._config.actionMap[target]);
      const risk = gapToRisk(gap);

      // Compute a representative current value — the worst metric average
      const metricValues = Object.values(mod.metricScores).map((m) => m.current);
      const currentValue =
        metricValues.length > 0
          ? metricValues.reduce((a, b) => a + b, 0) / metricValues.length
          : 0.5;

      const expectedValue = Math.min(
        1,
        currentValue + gap * this._config.improvementFactor,
      );

      // Build rationale from module data
      const trend = mod.trend;
      const trendLabel =
        trend === "declining"
          ? "declining trend"
          : trend === "improving"
            ? "improving trend"
            : "stable trend";

      const rationale = `[${target}] ${mod.module} has ${(gap * 100).toFixed(0)}% improvement potential (${trendLabel}). Action ${action} targets worst metrics with expected gain of +${((expectedValue - currentValue) * 100).toFixed(1)}%.`;

      proposals.push({
        id: shortId(),
        title: `${action} ${mod.module}`,
        targetModule: target,
        action,
        currentValue,
        expectedValue,
        risk,
        rationale,
        createdAt: now,
      });
    }

    return proposals;
  }
}
