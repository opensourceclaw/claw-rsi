"use strict";
/**
 * Analyzer — Detects failure patterns and improvement opportunities
 * from a HealthSnapshot.
 *
 * v0.1 applies simple threshold-based heuristics to the three built-in
 * metrics.  v1.0+ will incorporate metacognitive signals (meta-d',
 * M-ratio) and training-curve analysis from claw-rl.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Analyzer = void 0;
// ---------------------------------------------------------------------------
// Default thresholds
// ---------------------------------------------------------------------------
const DEFAULT_THRESHOLDS = {
    healthScore: 0.70,
    coverageScore: 0.60,
    performanceScore: 0.65,
};
const SUGGESTED_FIXES = {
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
class Analyzer {
    _thresholds;
    _customRules;
    constructor(thresholds) {
        this._thresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };
        this._customRules = [];
    }
    /** Register a custom analysis rule (v0.1 stub). */
    addRule(rule) {
        this._customRules.push(rule);
    }
    /** Run analysis rules against the snapshot. */
    analyze(snapshot) {
        const findings = [];
        // Map snapshot fields to an iterable of (name, value) pairs.
        const metrics = {
            healthScore: snapshot.healthScore,
            coverageScore: snapshot.coverageScore,
            performanceScore: snapshot.performanceScore,
        };
        for (const [metric, value] of Object.entries(metrics)) {
            const threshold = this._thresholds[metric];
            if (threshold === undefined)
                continue;
            if (value < threshold) {
                const gap = (threshold - value) / threshold;
                let severity;
                if (gap > 0.5) {
                    severity = "critical";
                }
                else if (gap > 0.25) {
                    severity = "warning";
                }
                else {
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
        let summary;
        if (findings.length === 0) {
            summary = "All metrics healthy.";
        }
        else {
            const parts = [];
            if (criticalCount > 0)
                parts.push(`${criticalCount} critical`);
            if (warningCount > 0)
                parts.push(`${warningCount} warning`);
            if (infoCount > 0)
                parts.push(`${infoCount} info`);
            summary = `${findings.length} issue${findings.length !== 1 ? "s" : ""} detected: ${parts.join(", ")}.`;
        }
        return { findings, summary };
    }
}
exports.Analyzer = Analyzer;
