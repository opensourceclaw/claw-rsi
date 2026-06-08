/**
 * Analyzer — Detects failure patterns and improvement opportunities
 * from a HealthSnapshot.
 *
 * v0.1 applies simple threshold-based heuristics to the three built-in
 * metrics.  v1.0+ will incorporate metacognitive signals (meta-d',
 * M-ratio) and training-curve analysis from claw-rl.
 */

import { HealthSnapshot } from "./observer.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** How urgent a finding is. */
export type Severity = "info" | "warning" | "critical";

/** A single finding — either a problem or an opportunity. */
export interface Finding {
  /** The metric that triggered this finding. */
  metric: string;
  /** The current value of the metric. */
  value: number;
  /** The threshold that was violated (if applicable). */
  threshold: number;
  /** Human-readable description. */
  message: string;
  /** Urgency level. */
  severity: Severity;
  /** Suggested remediation. */
  suggestedFix: string;
}

/** Output of one analysis pass. */
export interface AnalysisReport {
  /** All findings from this analysis. */
  findings: Finding[];
  /** One-line summary string. */
  summary: string;
}

// ---------------------------------------------------------------------------
// Default thresholds
// ---------------------------------------------------------------------------

const DEFAULT_THRESHOLDS: Record<string, number> = {
  healthScore: 0.70,
  coverageScore: 0.60,
  performanceScore: 0.65,
};

const SUGGESTED_FIXES: Record<string, Record<string, string>> = {
  healthScore: {
    critical: "Investigate and resolve critical health degradation immediately — check error logs and module status.",
    warning: "Review system health trends and consider preventive maintenance.",
    info: "Monitor health score for further degradation.",
  },
  coverageScore: {
    critical: "Add integration tests for uncovered critical paths to raise coverage above 60%.",
    warning: "Expand test coverage — focus on edge cases and error paths.",
    info: "Consider adding more unit tests for non-critical modules.",
  },
  performanceScore: {
    critical: "Profile and optimize hot paths — latency or throughput targets are being missed.",
    warning: "Review performance benchmarks and optimize slow endpoints.",
    info: "Minor performance optimizations available for exploration.",
  },
};

// ---------------------------------------------------------------------------
// Analyzer
// ---------------------------------------------------------------------------

export class Analyzer {
  private _thresholds: Record<string, number>;
  private _customRules: Array<unknown>;

  constructor(
    thresholds?: Record<string, number>,
  ) {
    this._thresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };
    this._customRules = [];
  }

  /** Register a custom analysis rule (v0.1 stub). */
  addRule(rule: unknown): void {
    this._customRules.push(rule);
  }

  /** Run analysis rules against the snapshot. */
  analyze(snapshot: HealthSnapshot): AnalysisReport {
    const findings: Finding[] = [];

    // Map snapshot fields to an iterable of (name, value) pairs.
    const metrics: Record<string, number> = {
      healthScore: snapshot.healthScore,
      coverageScore: snapshot.coverageScore,
      performanceScore: snapshot.performanceScore,
    };

    for (const [metric, value] of Object.entries(metrics)) {
      const threshold = this._thresholds[metric];
      if (threshold === undefined) continue;

      if (value < threshold) {
        const gap = (threshold - value) / threshold;
        let severity: Severity;
        if (gap > 0.5) {
          severity = "critical";
        } else if (gap > 0.25) {
          severity = "warning";
        } else {
          severity = "info";
        }

        const fixMap = SUGGESTED_FIXES[metric];
        const suggestedFix = fixMap ? (fixMap[severity] ?? "Review and address the issue.") : "Review and address the issue.";

        findings.push({
          metric,
          value,
          threshold,
          message: `${metric} = ${value.toFixed(3)} is below threshold ${threshold.toFixed(2)} (gap=${(gap * 100).toFixed(0)}%)`,
          severity,
          suggestedFix,
        });
      }
    }

    // Build summary.
    const criticalCount = findings.filter((f) => f.severity === "critical").length;
    const warningCount = findings.filter((f) => f.severity === "warning").length;
    const infoCount = findings.filter((f) => f.severity === "info").length;

    let summary: string;
    if (findings.length === 0) {
      summary = "All metrics healthy.";
    } else {
      const parts: string[] = [];
      if (criticalCount > 0) parts.push(`${criticalCount} critical`);
      if (warningCount > 0) parts.push(`${warningCount} warning`);
      if (infoCount > 0) parts.push(`${infoCount} info`);
      summary = `${findings.length} issue${findings.length !== 1 ? "s" : ""} detected: ${parts.join(", ")}.`;
    }

    return { findings, summary };
  }
}
