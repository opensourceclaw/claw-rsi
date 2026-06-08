/**
 * claw-cog health collectors — bridge to ConsciousAgent.
 *
 * Graceful fallback: if claw-cog is unavailable or its agent hasn't been
 * initialized, each collector returns a neutral default (0.5).
 *
 * Metrics:
 *   - cogConfidenceCollector:  meta-d' confidence from getMetaDReport()
 *   - cogCalibrationCollector: calibration score (confidence/correctness alignment)
 *   - cogTemporalCollector:    temporal awareness from getTemporalState()
 */
import type { MetricCollector } from "./observer.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface CogAgent {
  getMetaDReport(): { metaDPrime: number; meanConfidence: number; confidenceVariance: number; type1Accuracy: number; calibrationScore: number };
  getTemporalState(): { temporalAwareness: number; sessionElapsedMs: number; dayProgress: number };
}

let _agent: CogAgent | null = null;
let _loadAttempted = false;

function getAgent(): CogAgent | null {
  if (_loadAttempted) return _agent;
  _loadAttempted = true;

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const cog = require("claw-cog");
    if (cog && cog.ConsciousAgent) {
      _agent = new cog.ConsciousAgent();
      return _agent;
    }
  } catch {
    // claw-cog unavailable — graceful fallback
  }

  _agent = null;
  return null;
}

function clamp(v: number): number {
  return Math.max(0, Math.min(1, v));
}

// ---------------------------------------------------------------------------
// Collectors
// ---------------------------------------------------------------------------

/**
 * Confidence score from meta-d' report.
 * Maps metaDPrime to 0-1 range (typical meta-d' values are 0-4, higher is better).
 */
export function cogConfidenceCollector(): number {
  try {
    const agent = getAgent();
    if (!agent) return 0.5;
    const report = agent.getMetaDReport();
    // metaDPrime typically 0-4, normalize to 0-1
    return clamp(report.metaDPrime / 4.0);
  } catch {
    return 0.5;
  }
}

/**
 * Calibration score — how well confidence tracks correctness.
 * Directly returns calibrationScore from the meta-d' report.
 */
export function cogCalibrationCollector(): number {
  try {
    const agent = getAgent();
    if (!agent) return 0.5;
    const report = agent.getMetaDReport();
    return clamp(report.calibrationScore);
  } catch {
    return 0.5;
  }
}

/**
 * Temporal awareness — how well the agent tracks session/real-world time.
 */
export function cogTemporalCollector(): number {
  try {
    const agent = getAgent();
    if (!agent) return 0.5;
    const state = agent.getTemporalState();
    return clamp(state.temporalAwareness);
  } catch {
    return 0.5;
  }
}

/**
 * Creates an array of { metricName, label, collector } entries
 * for cog-related metrics.
 */
export function createCogCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];

  return [
    { metricName: "cogConfidence",   label: "claw-cog", collector: cogConfidenceCollector },
    { metricName: "cogCalibration",  label: "claw-cog", collector: cogCalibrationCollector },
    { metricName: "cogTemporal",     label: "claw-cog", collector: cogTemporalCollector },
  ];
}
