/** claw-rsi v5.1.0 — RSI Capability Adapter */

import { RSILoop } from "../rsi_loop.js";
import { Observer } from "../observer.js";
import { Analyzer } from "../analyzer.js";
import { PatternLibrary } from "../evolution/pattern_library.js";
import { RSIScheduler } from "../scheduler.js";
import type { SchedulerConfig, SchedulerState } from "../scheduler.js";
import type { IRSICapability, PatternSummary } from "./types.js";
import type { RSICycleResult, HealthSnapshot, AnalysisReport, RSIConfig } from "../index.js";

export class RSICapability implements IRSICapability {
  readonly name = "rsi" as const;
  readonly version = "5.1.0";

  private loop: RSILoop;
  private observer: Observer;
  private analyzer: Analyzer;
  private patterns: PatternLibrary;
  private scheduler: RSIScheduler;
  private disposed = false;

  constructor(config?: Partial<RSIConfig>) {
    this.observer = new Observer();
    this.analyzer = new Analyzer();
    this.patterns = new PatternLibrary();
    this.loop = new RSILoop({
      observer: this.observer,
      analyzer: this.analyzer,
      ...(config ? { config } : {}),
    });
    this.scheduler = new RSIScheduler(this.loop);
  }

  async runCycle(): Promise<RSICycleResult> {
    this.checkDisposed();
    return this.loop.runCycle();
  }

  async getHealth(): Promise<HealthSnapshot> {
    this.checkDisposed();
    return this.observer.collect();
  }

  async analyze(snapshot?: HealthSnapshot): Promise<AnalysisReport> {
    this.checkDisposed();
    const snap = snapshot ?? this.observer.collect();
    return this.analyzer.analyze(snap);
  }

  async getPatterns(): Promise<PatternSummary[]> {
    this.checkDisposed();
    return this.patterns.getAll().map((p) => ({
      id: p.id,
      pattern: p.content,
      type: p.type ?? "unknown",
      confidence: p.confidence,
    }));
  }

  // v5.1.0 — Scheduler

  getSchedulerStatus(): SchedulerState {
    this.checkDisposed();
    return this.scheduler.getStatus();
  }

  startScheduler(config?: Partial<SchedulerConfig>): void {
    this.checkDisposed();
    if (config) {
      this.scheduler.updateConfig(config);
      if (config.enabled === undefined) {
        this.scheduler.updateConfig({ enabled: true });
      }
    } else {
      this.scheduler.updateConfig({ enabled: true });
    }
    this.scheduler.start();
  }

  stopScheduler(): void {
    this.checkDisposed();
    this.scheduler.stop();
  }

  async dispose(): Promise<void> {
    this.scheduler.stop();
    this.disposed = true;
  }

  private checkDisposed(): void {
    if (this.disposed) {
      throw new Error("RSICapability has been disposed");
    }
  }
}
