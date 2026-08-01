/** claw-rsi v5.0.0 — Capability Layer Types */

import type { RSICycleResult, HealthSnapshot, AnalysisReport } from "../index.js";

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
  dispose(): Promise<void>;
}
