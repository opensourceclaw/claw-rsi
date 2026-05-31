"use strict";
/**
 * Proposer — Generates improvement proposals from an AnalysisReport.
 *
 * Each proposal targets a specific domain and carries enough metadata
 * for the Verifier to validate it and for human reviewers to approve it.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Proposer = void 0;
const crypto_1 = __importDefault(require("crypto"));
// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function shortId() {
    return crypto_1.default.randomBytes(6).toString("hex");
}
// ---------------------------------------------------------------------------
// Proposer
// ---------------------------------------------------------------------------
class Proposer {
    /**
     * Generate up to *maxN* improvement proposals from the analysis report.
     *
     * Low-severity findings are skipped when the proposal quota is exhausted.
     */
    propose(report, maxN = 3) {
        const proposals = [];
        for (const finding of report.findings) {
            if (finding.severity === "info" && proposals.length >= maxN)
                continue;
            if (proposals.length >= maxN)
                break;
            const proposal = this._findingToProposal(finding);
            if (proposal !== null) {
                proposals.push(proposal);
            }
        }
        return proposals;
    }
    /** Map a single Finding to a concrete ImprovementProposal. */
    _findingToProposal(finding) {
        const gap = finding.threshold > 0
            ? (finding.threshold - finding.value) / finding.threshold
            : 0;
        const metric = finding.metric;
        switch (metric) {
            case "healthScore": {
                const riskLevel = gap > 0.5 ? "high" : gap > 0.25 ? "medium" : "low";
                return {
                    id: shortId(),
                    title: "Improve system health score",
                    domain: "code",
                    description: `System health score is ${finding.value.toFixed(3)}, which is ` +
                        `${(gap * 100).toFixed(0)}% below the ${finding.threshold.toFixed(2)} target. ` +
                        "Investigate error logs, reduce exception rates, and stabilize core modules.",
                    expectedImpact: `Expected improvement: +${(gap * 0.5).toFixed(0)}% to +${(gap * 0.8).toFixed(0)}%`,
                    riskLevel,
                    sourceFinding: metric,
                };
            }
            case "coverageScore": {
                const riskLevel = gap > 0.5 ? "medium" : "low";
                return {
                    id: shortId(),
                    title: "Increase test coverage",
                    domain: "test",
                    description: `Coverage score is ${finding.value.toFixed(3)}, below the ` +
                        `${finding.threshold.toFixed(2)} threshold. Add tests for uncovered ` +
                        "critical paths, focusing on integration and edge-case scenarios.",
                    expectedImpact: `Expected coverage improvement: +${(gap * 0.6).toFixed(0)}% to +${(gap * 0.9).toFixed(0)}%`,
                    riskLevel,
                    sourceFinding: metric,
                };
            }
            case "performanceScore": {
                const riskLevel = gap > 0.5 ? "high" : gap > 0.25 ? "medium" : "low";
                return {
                    id: shortId(),
                    title: "Optimize runtime performance",
                    domain: "config",
                    description: `Performance score is ${finding.value.toFixed(3)}, below the ` +
                        `${finding.threshold.toFixed(2)} target. Review and tune configuration ` +
                        "parameters, cache settings, and concurrency limits.",
                    expectedImpact: `Expected improvement: +${(gap * 0.4).toFixed(0)}% to +${(gap * 0.7).toFixed(0)}%`,
                    riskLevel,
                    sourceFinding: metric,
                };
            }
            default: {
                const riskLevel = gap > 0.5 ? "high" : "medium";
                return {
                    id: shortId(),
                    title: `Investigate ${metric} degradation`,
                    domain: "process",
                    description: `Metric ${metric} = ${finding.value.toFixed(3)} is below the ` +
                        `${finding.threshold.toFixed(2)} threshold (gap=${(gap * 100).toFixed(0)}%). ` +
                        "Root cause analysis required.",
                    expectedImpact: "N/A — investigation needed.",
                    riskLevel,
                    sourceFinding: metric,
                };
            }
        }
    }
}
exports.Proposer = Proposer;
