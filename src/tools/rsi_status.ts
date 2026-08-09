/**
 * claw-rsi v5.2.0 — rsi_status tool
 * Reports RSI system status including effect tracking summary.
 */

import type { Observer, HealthSnapshot } from "../observer.js";
import type { RSIScheduler, SchedulerState } from "../scheduler.js";
import type { RSICycleResult } from "../rsi_loop.js";
import type { EffectSummary } from "../effect-tracker.js";

export interface StatusInput {}

export interface StatusOutput {
  scheduler: SchedulerState;
  lastCycle: RSICycleResult | null;
  health: HealthSnapshot | null;
  effects: EffectSummary;
}

export async function rsiStatus(
  scheduler: RSIScheduler,
  observer: Observer,
  _input: StatusInput = {},
): Promise<StatusOutput> {
  const schedulerState = scheduler.getStatus();
  const health = await observer.collect();
  return {
    scheduler: schedulerState,
    lastCycle: schedulerState.lastRun,
    health,
    effects: schedulerState.effects,
  };
}
