/**
 * claw-rsi v5.2.0 — EffectTracker
 * Tracks before/after metrics for applied proposals.
 */

import * as fs from "fs";
import * as path from "path";

export interface EffectRecord {
  proposalId: string;
  beforeMetrics: Record<string, number>;
  afterMetrics: Record<string, number>;
  appliedAt: number;
  measuredAt: number;
  effect: "improved" | "regressed" | "neutral";
  delta: Record<string, number>;
}

export interface EffectSummary {
  total: number;
  improved: number;
  regressed: number;
  neutral: number;
}

const EFFECT_THRESHOLD = 0.05; // 5%

export class EffectTracker {
  private history: EffectRecord[] = [];
  private storagePath: string;

  constructor(storagePath?: string) {
    this.storagePath = storagePath ?? path.join(process.cwd(), ".devclaw", "rsi-effects.json");
    this.load();
  }

  recordBefore(proposalId: string, metrics: Record<string, number>): void {
    // Store in-memory; will be completed when recordAfter is called
  }

  recordAfter(proposalId: string, metrics: Record<string, number>): EffectRecord {
    const beforeEntry = this.history.find(r => r.proposalId === proposalId);
    const beforeMetrics = beforeEntry?.beforeMetrics ?? {};

    const delta: Record<string, number> = {};
    for (const key of Object.keys(metrics)) {
      const before = beforeMetrics[key] ?? metrics[key];
      delta[key] = metrics[key] - before;
    }

    const effect = this.classify(delta, beforeMetrics);

    const record: EffectRecord = {
      proposalId,
      beforeMetrics,
      afterMetrics: { ...metrics },
      appliedAt: Date.now(),
      measuredAt: Date.now(),
      effect,
      delta,
    };

    // Replace pending entry if exists (measuredAt === 0 means pending)
    const idx = this.history.findIndex(r => r.proposalId === proposalId && r.measuredAt === 0);
    if (idx >= 0) {
      this.history[idx] = record;
    } else {
      this.history.push(record);
    }
    this.persist();
    return record;
  }

  /** Store pending record before proposal is applied */
  storePending(proposalId: string, metrics: Record<string, number>): void {
    // Remove any previous entry for this proposal
    this.history = this.history.filter(r => r.proposalId !== proposalId);
    this.history.push({
      proposalId,
      beforeMetrics: { ...metrics },
      afterMetrics: {},
      appliedAt: Date.now(),
      measuredAt: 0,
      effect: "neutral",
      delta: {},
    });
  }

  getHistory(proposalId?: string): EffectRecord[] {
    if (proposalId) {
      return this.history.filter(r => r.proposalId === proposalId && r.measuredAt > 0);
    }
    return this.history.filter(r => r.measuredAt > 0);
  }

  getSummary(): EffectSummary {
    const completed = this.getHistory();
    return {
      total: completed.length,
      improved: completed.filter(r => r.effect === "improved").length,
      regressed: completed.filter(r => r.effect === "regressed").length,
      neutral: completed.filter(r => r.effect === "neutral").length,
    };
  }

  persist(): void {
    const dir = path.dirname(this.storagePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.storagePath, JSON.stringify(this.history, null, 2), "utf-8");
  }

  load(): void {
    try {
      if (fs.existsSync(this.storagePath)) {
        const data = fs.readFileSync(this.storagePath, "utf-8");
        this.history = JSON.parse(data);
      }
    } catch {
      this.history = [];
    }
  }

  private classify(delta: Record<string, number>, beforeMetrics: Record<string, number>): EffectRecord["effect"] {
    const entries = Object.entries(delta);
    if (entries.length === 0) return "neutral";
    for (const [key, change] of entries) {
      const base = Math.abs(beforeMetrics[key] ?? 1) || 1;
      const pct = change / base;
      if (pct > EFFECT_THRESHOLD) return "improved";
      if (pct < -EFFECT_THRESHOLD) return "regressed";
    }
    return "neutral";
  }
}
