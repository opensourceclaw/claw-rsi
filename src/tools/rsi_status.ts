/**
 * claw-rsi v5.2.0 — rsi_status tool
 * Reports RSI system status including effect tracking summary.
 */

import type { Observer, HealthSnapshot } from "../observer.js";
import type { RSIScheduler, SchedulerState } from "../scheduler.js";
import type { RSICycleResult } from "../rsi_loop.js";
import type { EffectSummary } from "../effect-tracker.js";
import { computeFirstDivergenceKpi, loadDivergenceLedger } from "../diagnostics/first_divergence_kpi.js";
import type { FirstDivergenceKpi } from "../diagnostics/first_divergence_kpi.js";
import { readCardStats } from "../error-pattern-sink.js";
import type { AutonomyAnnotation } from "../diagnostics/autonomy.js";

export interface StatusInput {}

export interface StatusOutput {
  scheduler: SchedulerState;
  lastCycle: RSICycleResult | null;
  health: HealthSnapshot | null;
  effects: EffectSummary;
  /** v5.8.0 T1 报告面（设计 §3.4）：缺数据 → insufficient 面；读面异常 → null。 */
  firstDivergenceKpi?: FirstDivergenceKpi | null;
  /** v5.8.0 T4 — autonomy 标注位（只建字段，不强制填充）。 */
  autonomy?: AutonomyAnnotation;
}

export async function rsiStatus(
  scheduler: RSIScheduler,
  observer: Observer,
  _input: StatusInput = {},
): Promise<StatusOutput> {
  const schedulerState = scheduler.getStatus();
  const health = await observer.collect();
  let firstDivergenceKpi: FirstDivergenceKpi | null = null;
  try {
    firstDivergenceKpi = computeFirstDivergenceKpi(
      loadDivergenceLedger(process.cwd()),
      readCardStats(),
    );
  } catch {
    firstDivergenceKpi = null;
  }
  return {
    scheduler: schedulerState,
    lastCycle: schedulerState.lastRun,
    health,
    effects: schedulerState.effects,
    firstDivergenceKpi,
  };
}
