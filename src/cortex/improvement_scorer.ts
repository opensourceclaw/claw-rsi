/**
 * Improvement Scorer — computes per-module improvement potential.
 *
 * Pure-logic module (no external deps). Accepts health metrics from
 * all modules and outputs improvement potential scores (0-1), with
 * trend-aware prioritisation.
 *
 * Heuristics:
 *   - Larger gap from 1.0 → higher potential
 *   - Declining trend → higher priority
 *   - Cross-module weighting based on metric type
 */

import type { AggregationReport } from "./failure_aggregator.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TrendDirection = "improving" | "declining" | "stable" | "unknown";

export interface ModuleMetrics {
  /** Module name (e.g. "mem", "cog", "rl") */
  module: string;
  /** Key-value pairs of metric name → score (0-1) */
  metrics: Record<string, number>;
  /** Previous scores for trend detection */
  previousMetrics?: Record<string, number>;
  /** Optional failure aggregation for this module */
  failureReport?: AggregationReport;
}

export interface ModuleScore {
  /** Module name */
  module: string;
  /** Improvement potential (0-1). Higher = more room to improve. */
  improvementPotential: number;
  /** Per-metric scores */
  metricScores: Record<string, { current: number; potential: number; trend: TrendDirection }>;
  /** Overall trend direction */
  trend: TrendDirection;
  /** Priority rank (1 = highest priority to improve) */
  priority: number;
}

export interface ImprovementReport {
  /** Per-module scores, sorted by priority (highest first) */
  modules: ModuleScore[];
  /** Overall system improvement potential */
  overallPotential: number;
  /** Recommended focus areas */
  recommendations: string[];
  /** Timestamp */
  timestamp: number;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** How much each module's trend affects its priority multiplier */
const TREND_MULTIPLIER: Record<TrendDirection, number> = {
  declining: 1.3,
  stable: 1.0,
  improving: 0.7,
  unknown: 1.0,
};

/** Default metric weights — some metrics are more critical */
const METRIC_WEIGHTS: Record<string, number> = {
  healthScore: 1.5,
  coverageScore: 1.0,
  performanceScore: 1.2,
  // cog
  cogConfidence: 1.3,
  cogCalibration: 1.2,
  cogTemporal: 0.8,
  // rl
  rlTrainingProgress: 1.1,
  rlRewardWeight: 1.0,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function computeTrend(current: number, previous?: number): TrendDirection {
  if (previous === undefined) return "unknown";
  const delta = current - previous;
  if (delta > 0.05) return "improving";
  if (delta < -0.05) return "declining";
  return "stable";
}

// ---------------------------------------------------------------------------
// ImprovementScorer
// ---------------------------------------------------------------------------

export class ImprovementScorer {
  /**
   * Score improvement potential across all modules.
   *
   * For each metric: potential = 1 - value.  Weighted by metric criticality
   * and trend direction.  Module with highest potential is priority #1.
   */
  score(modules: ModuleMetrics[]): ImprovementReport {
    const scores: ModuleScore[] = [];

    for (const mod of modules) {
      const metricScores: ModuleScore["metricScores"] = {};
      let totalWeight = 0;
      let weightedPotential = 0;

      for (const [metricName, value] of Object.entries(mod.metrics)) {
        const previous = mod.previousMetrics?.[metricName];
        const trend = computeTrend(value, previous);
        const weight = METRIC_WEIGHTS[metricName] ?? 1.0;
        const rawPotential = 1 - value; // gap from 1.0
        const trendAdjustedPotential = rawPotential * TREND_MULTIPLIER[trend];

        metricScores[metricName] = {
          current: value,
          potential: trendAdjustedPotential,
          trend,
        };

        weightedPotential += trendAdjustedPotential * weight;
        totalWeight += weight;
      }

      const avgPotential = totalWeight > 0 ? weightedPotential / totalWeight : 0;
      // Normalise to 0-1
      const improvementPotential = Math.min(1, avgPotential);

      // Module-level trend: use majority of metric trends
      const trends = Object.values(metricScores).map((m) => m.trend);
      const declining = trends.filter((t) => t === "declining").length;
      const improving = trends.filter((t) => t === "improving").length;
      const moduleTrend: TrendDirection =
        declining > improving ? "declining" :
        improving > declining ? "improving" : "stable";

      scores.push({
        module: mod.module,
        improvementPotential,
        metricScores,
        trend: moduleTrend,
        priority: 0, // filled after sort
      });
    }

    // Sort by improvementPotential descending, then declining trend first
    scores.sort((a, b) => {
      if (Math.abs(b.improvementPotential - a.improvementPotential) > 0.01) {
        return b.improvementPotential - a.improvementPotential;
      }
      // Tiebreak: declining first
      return (a.trend === "declining" ? -1 : 1) - (b.trend === "declining" ? -1 : 1);
    });

    // Assign priorities
    for (let i = 0; i < scores.length; i++) {
      scores[i].priority = i + 1;
    }

    // Overall potential: weighted by module count
    const overallPotential = scores.length > 0
      ? scores.reduce((s, m) => s + m.improvementPotential, 0) / scores.length
      : 0;

    // Recommendations
    const recommendations: string[] = [];
    for (const ms of scores) {
      const worstMetrics = Object.entries(ms.metricScores)
        .sort((a, b) => b[1].potential - a[1].potential)
        .slice(0, 2);
      for (const [name, score] of worstMetrics) {
        const trendLabel = score.trend === "declining" ? " (declining)" : "";
        recommendations.push(
          `[${ms.module}#${ms.priority}] ${name}: ${(score.current * 100).toFixed(0)}% → potential +${(score.potential * 100).toFixed(0)}%${trendLabel}`,
        );
      }
    }

    return {
      modules: scores,
      overallPotential,
      recommendations: recommendations.slice(0, 6),
      timestamp: Date.now(),
    };
  }

  /**
   * Quick score from a single HealthSnapshot-like object.
   */
  quickScore(
    metrics: Record<string, number>,
  ): { potential: number; trend: TrendDirection } {
    const values = Object.values(metrics);
    if (values.length === 0) return { potential: 0, trend: "unknown" };

    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    return {
      potential: Math.min(1, 1 - avg),
      trend: "unknown",
    };
  }
}
