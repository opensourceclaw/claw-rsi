/**
 * Analyzer — Detects failure patterns and improvement opportunities
 * from a HealthSnapshot.
 *
 * v0.1 applies simple threshold-based heuristics to the three built-in
 * metrics.  v1.0+ will incorporate metacognitive signals (meta-d',
 * M-ratio) and training-curve analysis from claw-rl.
 */
import { HealthSnapshot } from "./observer";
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
export declare class Analyzer {
    private _thresholds;
    private _customRules;
    constructor(thresholds?: Record<string, number>);
    /** Register a custom analysis rule (v0.1 stub). */
    addRule(rule: unknown): void;
    /** Run analysis rules against the snapshot. */
    analyze(snapshot: HealthSnapshot): AnalysisReport;
}
