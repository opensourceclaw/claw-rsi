/**
 * Verifier — Validates improvement proposals before they are applied.
 *
 * v0.1 implements three verification gates:
 *   1. Safety gate       — rejects proposals touching protected domains.
 *   2. Risk-level gate   — rejects proposals whose risk exceeds the maximum.
 *   3. Plausibility gate — rejects proposals with unrealistic impact claims.
 *
 * v1.0+ will delegate to claw-gov L1-L6 and run sandboxed PEV-Loop simulations.
 */
import { ImprovementProposal, ProposalDomain } from "./proposer";
import { HealthSnapshot } from "./observer";
/** Result of verifying a single proposal. */
export interface Verdict {
    /** Whether the proposal passed all gates. */
    passed: boolean;
    /** Human-readable reason for the verdict. */
    reason: string;
    /** Optional structured details. */
    details?: Record<string, unknown>;
}
export declare class Verifier {
    private _autoApproveDomains;
    private _maxRiskAccepted;
    constructor(options?: {
        autoApproveDomains?: ProposalDomain[];
        maxRiskAccepted?: "low" | "medium" | "high";
    });
    /**
     * Run all verification gates against the proposal.
     *
     * Returns a Verdict with `passed: true` if all gates pass, or `passed: false`
     * with a descriptive reason otherwise.
     */
    verify(proposal: ImprovementProposal, _snapshot: HealthSnapshot): Verdict;
}
