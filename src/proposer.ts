/**
 * Proposer — Generates improvement proposals from an AnalysisReport.
 *
 * Each proposal targets a specific domain and carries enough metadata
 * for the Verifier to validate it and for human reviewers to approve it.
 */

import crypto from "crypto";
import { AnalysisReport, Finding } from "./analyzer.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Which part of the system the proposal targets. */
export type ProposalDomain = "config" | "code" | "test" | "process";

/** A single improvement proposal with full audit lineage. */
export interface ImprovementProposal {
  /** Unique identifier (short hex hash). */
  id: string;
  /** Short human-readable title. */
  title: string;
  /** Target domain. */
  domain: ProposalDomain;
  /** Detailed description of the change. */
  description: string;
  /** Expected impact statement. */
  expectedImpact: string;
  /** Risk level. */
  riskLevel: "low" | "medium" | "high";
  /** Name of the metric that triggered this proposal. */
  sourceFinding: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function shortId(): string {
  return crypto.randomBytes(6).toString("hex");
}

// ---------------------------------------------------------------------------
// Proposer
// ---------------------------------------------------------------------------

export class Proposer {
  /**
   * Generate up to *maxN* improvement proposals from the analysis report.
   *
   * Low-severity findings are skipped when the proposal quota is exhausted.
   */
  propose(report: AnalysisReport, maxN: number = 3): ImprovementProposal[] {
    const proposals: ImprovementProposal[] = [];

    for (const finding of report.findings) {
      if (finding.severity === "info" && proposals.length >= maxN) continue;
      if (proposals.length >= maxN) break;

      const proposal = this._findingToProposal(finding);
      if (proposal !== null) {
        proposals.push(proposal);
      }
    }

    return proposals;
  }

  /** Map a single Finding to a concrete ImprovementProposal. */
  private _findingToProposal(finding: Finding): ImprovementProposal | null {
    const gap =
      finding.threshold > 0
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
          description:
            `System health score is ${finding.value.toFixed(3)}, which is ` +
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
          description:
            `Coverage score is ${finding.value.toFixed(3)}, below the ` +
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
          description:
            `Performance score is ${finding.value.toFixed(3)}, below the ` +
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
          description:
            `Metric ${metric} = ${finding.value.toFixed(3)} is below the ` +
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
