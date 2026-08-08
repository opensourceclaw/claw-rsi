/**
 * claw-rsi v5.1.0 — rsi_status tool
 * Reports RSI system status. Used as a DevClaw plugin tool.
 */

import type { Observer, HealthSnapshot } from "../observer.js";
import type { RSIScheduler, SchedulerState } from "../scheduler.js";
import type { RSICycleResult } from "../rsi_loop.js";

export interface StatusInput {}

export interface StatusOutput {
  scheduler: SchedulerState;
  lastCycle: RSICycleResult | null;
  health: HealthSnapshot | null;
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
  };
}
