/**
 * claw-rsi v5.1.0 — rsi_pull_signals tool
 * Pulls health metrics/signals from the RSI system. Used as a DevClaw plugin tool.
 */

import type { Observer, HealthSnapshot } from "../observer.js";
import type { Analyzer, AnalysisReport } from "../analyzer.js";

export interface PullSignalsInput {}

export interface PullSignalsOutput {
  health: HealthSnapshot;
  analysis: AnalysisReport | null;
}

export async function rsiPullSignals(
  observer: Observer,
  analyzer: Analyzer,
  _input: PullSignalsInput = {},
): Promise<PullSignalsOutput> {
  const health = await observer.collect();
  const analysis = await analyzer.analyze(health);
  return { health, analysis };
}
