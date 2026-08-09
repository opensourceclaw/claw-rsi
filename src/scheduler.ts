/**
 * claw-rsi v5.3.0 — RSIScheduler
 * Automatic scheduled RSI cycle trigger with effect tracking and history store.
 */

import { RSILoop } from "./rsi_loop.js";
import type { RSICycleResult } from "./rsi_loop.js";
import { EffectTracker } from "./effect-tracker.js";
import type { EffectSummary } from "./effect-tracker.js";
import { HistoryStore } from "./history-store.js";
import type { HistoryRecord } from "./history-store.js";
import { Observer } from "./observer.js";
import type { HealthSnapshot } from "./observer.js";

export interface SchedulerConfig {
  intervalMs: number;
  dryRun: boolean;
  maxProposalsPerCycle: number;
  enabled: boolean;
}

export interface SchedulerState {
  status: "idle" | "running" | "scheduled";
  lastRun: RSICycleResult | null;
  lastRunAt: number | null;
  nextRunAt: number | null;
  config: SchedulerConfig;
  effects: EffectSummary;
  historySummary: { total: number; successRate: number };
}

const DEFAULT_CONFIG: SchedulerConfig = {
  intervalMs: 6 * 60 * 60 * 1000, // 6 hours
  dryRun: true,
  maxProposalsPerCycle: 5,
  enabled: false,
};

export class RSIScheduler {
  private loop: RSILoop;
  private config: SchedulerConfig;
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastRun: RSICycleResult | null = null;
  private lastRunAt: number | null = null;
  private nextRunAt: number | null = null;
  private status: SchedulerState["status"] = "idle";
  private tracker: EffectTracker;
  private observer: Observer;
  private historyStore: HistoryStore;

  constructor(loop: RSILoop, config?: Partial<SchedulerConfig>, observer?: Observer) {
    this.loop = loop;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.tracker = new EffectTracker();
    this.observer = observer ?? new Observer();
    this.historyStore = new HistoryStore();
  }

  start(): void {
    if (!this.config.enabled) {
      throw new Error("Scheduler is not enabled. Set config.enabled=true first.");
    }
    if (this.timer) return;
    this.nextRunAt = Date.now() + this.config.intervalMs;
    this.status = "scheduled";
    this.timer = setInterval(() => {
      this.triggerNow();
    }, this.config.intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.nextRunAt = null;
    this.status = "idle";
  }

  async triggerNow(dryRun?: boolean): Promise<RSICycleResult> {
    this.status = "running";
    const prevDryRun = this.loop.config.dryRun;
    const prevMaxProposals = this.loop.config.maxProposals;

    const effectiveDryRun = dryRun ?? this.config.dryRun;
    this.loop.config.dryRun = effectiveDryRun;
    this.loop.config.maxProposals = this.config.maxProposalsPerCycle;

    // v5.2.0 — Capture before metrics for effect tracking
    let beforeSnapshot: HealthSnapshot | null = null;
    try {
      beforeSnapshot = await this.observer.collect();
    } catch {
      // Non-critical: proceed without metrics
    }

    try {
      const result = await this.loop.runCycle();
      this.lastRun = result;
      this.lastRunAt = Date.now();

      // v5.2.0 — Record effects for applied proposals
      if (!effectiveDryRun && beforeSnapshot && result.applied.length > 0) {
        try {
          const afterSnapshot = await this.observer.collect();
          for (const proposal of result.applied) {
            this.tracker.storePending(proposal.id, this.metricsFromSnapshot(beforeSnapshot));
            this.tracker.recordAfter(proposal.id, this.metricsFromSnapshot(afterSnapshot));
          }
        } catch {
          // Non-critical: effect tracking failure shouldn't break cycle
        }
      }

      // v5.3.0 — Record applied/rejected proposals to HistoryStore
      for (const proposal of [...result.applied, ...result.rejected]) {
        const effectRecords = this.tracker.getHistory(proposal.id);
        const domain = (proposal as any).domain ?? "unknown";
        this.historyStore.record({
          proposalId: proposal.id,
          title: proposal.title ?? proposal.id,
          targetModule: domain as any,
          action: "tune" as any,
          risk: "medium" as any,
          finalStatus: result.applied.includes(proposal) ? "applied" : "rejected",
          effect: effectRecords.length > 0 ? effectRecords[0] : null,
          addedToQueueAt: Date.now(),
          appliedAt: result.applied.includes(proposal) ? Date.now() : null,
          verifiedAt: null,
          recordedAt: Date.now(),
        });
      }

      return result;
    } finally {
      this.loop.config.dryRun = prevDryRun;
      this.loop.config.maxProposals = prevMaxProposals;
      this.status = this.timer ? "scheduled" : "idle";
      if (this.timer) {
        this.nextRunAt = Date.now() + this.config.intervalMs;
      }
    }
  }

  getStatus(): SchedulerState {
    const records = this.historyStore.getAll();
    const withEffect = records.filter(r => r.effect);
    const improved = withEffect.filter(r => r.effect!.effect === "improved").length;
    const historySummary = {
      total: records.length,
      successRate: withEffect.length > 0 ? Math.round((improved / withEffect.length) * 1000) / 1000 : 0,
    };
    return {
      status: this.status,
      lastRun: this.lastRun,
      lastRunAt: this.lastRunAt,
      nextRunAt: this.nextRunAt,
      config: { ...this.config },
      effects: this.tracker.getSummary(),
      historySummary,
    };
  }

  getEffectTracker(): EffectTracker {
    return this.tracker;
  }

  getHistory(): HistoryStore {
    return this.historyStore;
  }

  updateConfig(partial: Partial<SchedulerConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  private metricsFromSnapshot(snapshot: HealthSnapshot): Record<string, number> {
    const metrics: Record<string, number> = {};
    for (const [key, value] of Object.entries(snapshot)) {
      if (typeof value === "number") {
        metrics[key] = value;
      }
    }
    return metrics;
  }
}
