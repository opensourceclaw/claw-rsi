/**
 * claw-rsi v5.2.0 — RSIScheduler
 * Automatic scheduled RSI cycle trigger with dry-run mode and effect tracking.
 */

import { RSILoop } from "./rsi_loop.js";
import type { RSICycleResult } from "./rsi_loop.js";
import { EffectTracker } from "./effect-tracker.js";
import type { EffectSummary } from "./effect-tracker.js";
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

  constructor(loop: RSILoop, config?: Partial<SchedulerConfig>, observer?: Observer) {
    this.loop = loop;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.tracker = new EffectTracker();
    this.observer = observer ?? new Observer();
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
    return {
      status: this.status,
      lastRun: this.lastRun,
      lastRunAt: this.lastRunAt,
      nextRunAt: this.nextRunAt,
      config: { ...this.config },
      effects: this.tracker.getSummary(),
    };
  }

  getEffectTracker(): EffectTracker {
    return this.tracker;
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
