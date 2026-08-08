/**
 * claw-rsi v5.1.0 — rsi_run_cycle tool
 * Triggers an RSI cycle. Used as a DevClaw plugin tool.
 */

import type { RSIScheduler, SchedulerState } from "../scheduler.js";
import type { RSICycleResult } from "../rsi_loop.js";

export interface RunCycleInput {
  dryRun?: boolean;
}

export interface RunCycleOutput {
  success: boolean;
  result: RSICycleResult;
  schedulerState: SchedulerState;
}

export async function rsiRunCycle(
  scheduler: RSIScheduler,
  input: RunCycleInput = {},
): Promise<RunCycleOutput> {
  const result = await scheduler.triggerNow(input.dryRun);
  return {
    success: result.success,
    result,
    schedulerState: scheduler.getStatus(),
  };
}
