/**
 * claw-rsi v5.3.0 — SuccessRateStats
 * Aggregates success/failure rates per category.
 */

import type { HistoryRecord } from "./history-store.js";
import type { EvoAction, EvoRisk, EvoTarget } from "./evolution/types.js";

export interface CategoryStat {
  category: string;
  total: number;
  improved: number;
  regressed: number;
  neutral: number;
  successRate: number;
  averageDelta: number;
}

export interface ModuleActionPairStat {
  module: EvoTarget;
  action: EvoAction;
  total: number;
  improved: number;
  regressed: number;
  neutral: number;
  successRate: number;
  averageDelta: number;
}

export interface ROIEntry {
  pair: string;
  roi: number;
  successRate: number;
  total: number;
}

export interface SuccessRateReport {
  byTargetModule: CategoryStat[];
  byAction: CategoryStat[];
  byRisk: CategoryStat[];
  byModuleActionPair: ModuleActionPairStat[];
  overall: CategoryStat;
  roiRanking: ROIEntry[];
}

export class SuccessRateStats {
  private records: HistoryRecord[];

  constructor(records: HistoryRecord[]) {
    this.records = records;
  }

  compute(): SuccessRateReport {
    const withEffect = this.records.filter(r => r.effect !== null);
    return {
      byTargetModule: this.groupBy(withEffect, r => r.targetModule),
      byAction: this.groupBy(withEffect, r => r.action),
      byRisk: this.groupBy(withEffect, r => r.risk),
      byModuleActionPair: this.groupByPair(withEffect),
      overall: this.overallStat(withEffect),
      roiRanking: this.computeTopROI(withEffect, 10),
    };
  }

  getByCategory(category: "targetModule" | "action" | "risk"): CategoryStat[] {
    const withEffect = this.records.filter(r => r.effect !== null);
    return this.groupBy(withEffect, r => {
      if (category === "targetModule") return r.targetModule;
      if (category === "action") return r.action;
      return r.risk;
    });
  }

  getTopROI(n: number = 10): ROIEntry[] {
    return this.computeTopROI(this.records.filter(r => r.effect !== null), n);
  }

  private groupBy(records: HistoryRecord[], getKey: (r: HistoryRecord) => string): CategoryStat[] {
    const map = new Map<string, { total: number; improved: number; regressed: number; neutral: number; deltaSum: number; deltaCount: number }>();
    for (const r of records) {
      if (!r.effect) continue;
      const key = getKey(r);
      const entry = map.get(key) ?? { total: 0, improved: 0, regressed: 0, neutral: 0, deltaSum: 0, deltaCount: 0 };
      entry.total++;
      if (r.effect.effect === "improved") entry.improved++;
      else if (r.effect.effect === "regressed") entry.regressed++;
      else entry.neutral++;
      const deltaVals = Object.values(r.effect.delta);
      if (deltaVals.length > 0) {
        entry.deltaSum += deltaVals.reduce((a, b) => a + b, 0) / deltaVals.length;
        entry.deltaCount++;
      }
      map.set(key, entry);
    }
    return [...map.entries()].map(([category, d]) => ({
      category,
      total: d.total,
      improved: d.improved,
      regressed: d.regressed,
      neutral: d.neutral,
      successRate: d.total > 0 ? Math.round((d.improved / d.total) * 1000) / 1000 : 0,
      averageDelta: d.deltaCount > 0 ? Math.round((d.deltaSum / d.deltaCount) * 1000) / 1000 : 0,
    }));
  }

  private groupByPair(records: HistoryRecord[]): ModuleActionPairStat[] {
    const map = new Map<string, ModuleActionPairStat>();
    for (const r of records) {
      if (!r.effect) continue;
      const key = `${r.targetModule}:${r.action}`;
      const entry = map.get(key) ?? {
        module: r.targetModule, action: r.action,
        total: 0, improved: 0, regressed: 0, neutral: 0, successRate: 0, averageDelta: 0,
      };
      entry.total++;
      if (r.effect.effect === "improved") entry.improved++;
      else if (r.effect.effect === "regressed") entry.regressed++;
      else entry.neutral++;
      map.set(key, entry);
    }
    for (const entry of map.values()) {
      entry.successRate = entry.total > 0 ? Math.round((entry.improved / entry.total) * 1000) / 1000 : 0;
    }
    return [...map.values()];
  }

  private overallStat(records: HistoryRecord[]): CategoryStat {
    const all = this.groupBy(records, () => "overall");
    return all[0] ?? { category: "overall", total: 0, improved: 0, regressed: 0, neutral: 0, successRate: 0, averageDelta: 0 };
  }

  private computeTopROI(records: HistoryRecord[], n: number): ROIEntry[] {
    const pairs = this.groupByPair(records);
    const entries: ROIEntry[] = pairs.map(p => {
      const roi = p.successRate > 0
        ? p.successRate * Math.abs(p.averageDelta) / (1 - p.successRate + 0.01)
        : 0;
      return { pair: `${p.module}:${p.action}`, roi, successRate: p.successRate, total: p.total };
    });
    entries.sort((a, b) => b.roi - a.roi);
    return entries.slice(0, n);
  }
}
