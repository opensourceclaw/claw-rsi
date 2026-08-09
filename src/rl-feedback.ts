/**
 * claw-rsi v5.3.0 — RLFeedback
 * Formats historical insights as learning signals for claw-rl.
 */

import type { HistoryRecord } from "./history-store.js";
import type { PatternInsight } from "./pattern-analyzer.js";
import type { EvoAction, EvoTarget } from "./evolution/types.js";

export interface RLFSignal {
  signalType: "positive" | "negative" | "neutral";
  targetModule: EvoTarget;
  action: EvoAction;
  context: string;
  magnitude: number;
  evidenceCount: number;
  timestamp: number;
}

export interface RLFFeedback {
  signals: RLFSignal[];
  summary: { total: number; positive: number; negative: number; neutral: number };
  generatedAt: number;
}

export class RLFeedback {
  private records: HistoryRecord[];
  private insights: PatternInsight[];

  constructor(records: HistoryRecord[], insights: PatternInsight[] = []) {
    this.records = records;
    this.insights = insights;
  }

  generate(): RLFFeedback {
    const byPair = new Map<string, HistoryRecord[]>();
    for (const r of this.records) {
      if (!r.effect) continue;
      const key = `${r.targetModule}:${r.action}`;
      const arr = byPair.get(key) ?? [];
      arr.push(r);
      byPair.set(key, arr);
    }

    const signals: RLFSignal[] = [];
    for (const [key, records] of byPair) {
      const [module, action] = key.split(":") as [EvoTarget, EvoAction];
      const total = records.length;
      const improved = records.filter(r => r.effect?.effect === "improved").length;
      const successRate = total > 0 ? improved / total : 0;

      let signalType: RLFSignal["signalType"];
      let magnitude: number;
      if (successRate > 0.6) {
        signalType = "positive";
        magnitude = successRate;
      } else if (successRate < 0.3) {
        signalType = "negative";
        magnitude = 1 - successRate;
      } else {
        signalType = "neutral";
        magnitude = 0.5;
      }

      signals.push({
        signalType,
        targetModule: module,
        action,
        context: `${action} on ${module} has ${Math.round(successRate * 100)}% success rate (${total} attempts)`,
        magnitude,
        evidenceCount: total,
        timestamp: Date.now(),
      });
    }

    return {
      signals,
      summary: {
        total: signals.length,
        positive: signals.filter(s => s.signalType === "positive").length,
        negative: signals.filter(s => s.signalType === "negative").length,
        neutral: signals.filter(s => s.signalType === "neutral").length,
      },
      generatedAt: Date.now(),
    };
  }

  getSignalsForModule(module: EvoTarget): RLFSignal[] {
    return this.generate().signals.filter(s => s.targetModule === module);
  }

  toRLFormat(): string {
    return JSON.stringify(this.generate(), null, 2);
  }
}
