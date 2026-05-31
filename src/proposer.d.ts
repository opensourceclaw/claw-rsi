/**
 * Proposer — Generates improvement proposals from an AnalysisReport.
 *
 * Each proposal targets a specific domain and carries enough metadata
 * for the Verifier to validate it and for human reviewers to approve it.
 */
import { AnalysisReport } from "./analyzer";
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
export declare class Proposer {
    /**
     * Generate up to *maxN* improvement proposals from the analysis report.
     *
     * Low-severity findings are skipped when the proposal quota is exhausted.
     */
    propose(report: AnalysisReport, maxN?: number): ImprovementProposal[];
    /** Map a single Finding to a concrete ImprovementProposal. */
    private _findingToProposal;
}
