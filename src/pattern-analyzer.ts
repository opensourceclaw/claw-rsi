/**
 * claw-rsi v5.3.0 — PatternAnalyzer
 * Identifies correlations and recurring patterns in improvement history.
 */

import type { HistoryRecord } from "./history-store.js";
import type { EvoAction, EvoTarget } from "./evolution/types.js";

export type InsightType = "category_correlation" | "recurring_issue" | "module_hotspot" | "action_effectiveness";

export interface PatternInsight {
  type: InsightType;
  description: string;
  confidence: number;
  data: Record<string, unknown>;
}

export class PatternAnalyzer {
  private records: HistoryRecord[];

  constructor(records: HistoryRecord[]) {
    this.records = records;
  }

  analyze(): PatternInsight[] {
    if (this.records.length === 0) return [];
    return [
      ...this.analyzeActionEffectiveness(),
      ...this.analyzeModuleHotspots(),
      ...this.analyzeRecurringIssues(),
      ...this.analyzeCategoryCorrelations(),
    ];
  }

  analyzeActionEffectiveness(): PatternInsight[] {
    const byAction: Map<EvoAction, { total: number; improved: number }> = new Map();
    for (const r of this.records) {
      if (!r.effect) continue;
      const entry = byAction.get(r.action) ?? { total: 0, improved: 0 };
      entry.total++;
      if (r.effect.effect === "improved") entry.improved++;
      byAction.set(r.action, entry);
    }
    const insights: PatternInsight[] = [];
    for (const [action, data] of byAction) {
      if (data.total < 2) continue;
      const rate = data.improved / data.total;
      if (rate > 0.6) {
        insights.push({
          type: "action_effectiveness",
          description: `${action} actions show ${Math.round(rate * 100)}% improvement rate`,
          confidence: rate,
          data: { action, total: data.total, improved: data.improved, rate },
        });
      }
    }
    return insights;
  }

  analyzeModuleHotspots(): PatternInsight[] {
    const byModule: Map<EvoTarget, { total: number; regressed: number }> = new Map();
    for (const r of this.records) {
      if (!r.effect) continue;
      const entry = byModule.get(r.targetModule) ?? { total: 0, regressed: 0 };
      entry.total++;
      if (r.effect.effect === "regressed") entry.regressed++;
      byModule.set(r.targetModule, entry);
    }
    const insights: PatternInsight[] = [];
    for (const [module, data] of byModule) {
      if (data.total < 2) continue;
      const rate = data.regressed / data.total;
      if (rate > 0.3) {
        insights.push({
          type: "module_hotspot",
          description: `${module} module has ${Math.round(rate * 100)}% regression rate`,
          confidence: rate,
          data: { module, total: data.total, regressed: data.regressed, rate },
        });
      }
    }
    return insights;
  }

  analyzeRecurringIssues(): PatternInsight[] {
    const counts = new Map<string, number>();
    for (const r of this.records) {
      if (r.effect?.effect === "regressed") {
        const key = `${r.targetModule}:${r.action}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    const insights: PatternInsight[] = [];
    for (const [key, count] of counts) {
      if (count >= 2) {
        const [module, action] = key.split(":");
        insights.push({
          type: "recurring_issue",
          description: `${action} on ${module} regressed ${count} times`,
          confidence: Math.min(1, count / 5),
          data: { module, action, occurrences: count },
        });
      }
    }
    return insights;
  }

  analyzeCategoryCorrelations(): PatternInsight[] {
    const pairs = new Map<string, { total: number; improved: number }>();
    for (const r of this.records) {
      if (!r.effect) continue;
      const key = `${r.targetModule}:${r.action}:${r.risk}`;
      const entry = pairs.get(key) ?? { total: 0, improved: 0 };
      entry.total++;
      if (r.effect.effect === "improved") entry.improved++;
      pairs.set(key, entry);
    }
    const insights: PatternInsight[] = [];
    for (const [key, data] of pairs) {
      if (data.total < 3) continue;
      const rate = data.improved / data.total;
      if (rate > 0.7) {
        const [module, action, risk] = key.split(":");
        insights.push({
          type: "category_correlation",
          description: `${risk}-risk ${action} on ${module}: ${Math.round(rate * 100)}% success`,
          confidence: rate,
          data: { module, action, risk, total: data.total, improved: data.improved, rate },
        });
      }
    }
    return insights;
  }
}
