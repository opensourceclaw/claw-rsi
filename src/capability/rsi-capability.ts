/** claw-rsi v5.1.0 — RSI Capability Adapter */

import { RSILoop } from "../rsi_loop.js";
import { Observer } from "../observer.js";
import { Analyzer } from "../analyzer.js";
import { HistoryStore } from "../history-store.js";
import { EffectTracker } from "../effect-tracker.js";
import { ReflectStage } from "../reflect-stage.js";
import { PatternLibrary, PATTERN_REVERIFY_NOTICE, patternVerification } from "../evolution/pattern_library.js";
import { RSIScheduler } from "../scheduler.js";
import type { SchedulerConfig, SchedulerState } from "../scheduler.js";
import { exportCycleEvidence } from "../interop/cycle-evidence.js";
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
    // v5.6.0 T4 — 唯一组装点：共享 HistoryStore/EffectTracker 注入两侧——loop 的 reflect
    // 蒸馏 scheduler triggerNow 沉淀的记录（同一存储空间），scheduler 效果记录对 reflect 可见
    const historyStore = new HistoryStore();
    const effectTracker = new EffectTracker(undefined, 7);
    this.loop = new RSILoop({
      observer: this.observer,
      analyzer: this.analyzer,
      reflectStage: new ReflectStage({ history: historyStore, effects: effectTracker }),
      // v6.2.0 E2 — share history so the annealing-budget stagnation inputs
      // (recent progress + explored targets) have a real source.
      historyStore,
      ...(config ? { config } : {}),
    });
    this.scheduler = new RSIScheduler(this.loop, undefined, undefined, {
      historyStore,
      effectTracker,
    });
  }

  async runCycle(): Promise<RSICycleResult> {
    this.checkDisposed();
    const result = await this.loop.runCycle();
    // v6.0.0-rc.2 — Evidence Interop: same opt-in export as the scheduler path
    // (capability-triggered cycles bypass the scheduler); never throws.
    if (this.loop.config.evidenceExport) {
      await exportCycleEvidence({
        workspace: this.loop._divergenceLedgerWorkspace,
        cycle: result,
        includeCandidates: this.loop.config.candidateEvidence,
        includeExperienceCards: this.loop.config.experienceCards,
      });
    }
    return result;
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
      // P3 — every surfaced card carries its promotion status + the mandatory
      // reuse-time notice (a library fact is a hypothesis, not a fact).
      verification: patternVerification(p),
      notice: PATTERN_REVERIFY_NOTICE,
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
