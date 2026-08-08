/**
 * claw-rsi v5.1.0 — RSIScheduler
 * Automatic scheduled RSI cycle trigger with dry-run mode.
 */

import { RSILoop } from "./rsi_loop.js";
import type { RSICycleResult } from "./rsi_loop.js";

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

  constructor(loop: RSILoop, config?: Partial<SchedulerConfig>) {
    this.loop = loop;
    this.config = { ...DEFAULT_CONFIG, ...config };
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

    try {
      const result = await this.loop.runCycle();
      this.lastRun = result;
      this.lastRunAt = Date.now();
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
    };
  }

  updateConfig(partial: Partial<SchedulerConfig>): void {
    this.config = { ...this.config, ...partial };
  }
}
