/** claw-rsi v5.1.0 — Capability Layer Types */

import type { RSICycleResult, HealthSnapshot, AnalysisReport } from "../index.js";
import type { SchedulerConfig, SchedulerState } from "../scheduler.js";

export type { SchedulerConfig, SchedulerState };

export interface PatternSummary {
  id: string;
  pattern: string;
  type: string;
  confidence: number;
}

export interface IRSICapability {
  readonly name: "rsi";
  readonly version: string;

  runCycle(): Promise<RSICycleResult>;
  getHealth(): Promise<HealthSnapshot>;
  analyze(snapshot?: HealthSnapshot): Promise<AnalysisReport>;
  getPatterns(): Promise<PatternSummary[]>;

  // v5.1.0 — Scheduler
  getSchedulerStatus(): SchedulerState;
  startScheduler(config?: Partial<SchedulerConfig>): void;
  stopScheduler(): void;

  dispose(): Promise<void>;
}
