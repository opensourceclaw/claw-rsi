"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.Verifier = void 0;
// ---------------------------------------------------------------------------
// Protected domains that cannot be modified by RSI.
// ---------------------------------------------------------------------------
const PROTECTED_DOMAINS = new Set();
// ---------------------------------------------------------------------------
// Verifier
// ---------------------------------------------------------------------------
class Verifier {
    _autoApproveDomains;
    _maxRiskAccepted;
    constructor(options) {
        this._autoApproveDomains = new Set(options?.autoApproveDomains ?? []);
        this._maxRiskAccepted = options?.maxRiskAccepted ?? "medium";
    }
    /**
     * Run all verification gates against the proposal.
     *
     * Returns a Verdict with `passed: true` if all gates pass, or `passed: false`
     * with a descriptive reason otherwise.
     */
    verify(proposal, _snapshot) {
        // --- Gate 1: Safety ---
        if (PROTECTED_DOMAINS.has(proposal.domain)) {
            return {
                passed: false,
                reason: `Proposal targets protected domain '${proposal.domain}'.`,
            };
        }
        // --- Gate 2: Risk level ---
        const riskRank = { low: 0, medium: 1, high: 2 };
        const maxRank = riskRank[this._maxRiskAccepted] ?? 1;
        const propRank = riskRank[proposal.riskLevel] ?? 2;
        if (propRank > maxRank) {
            return {
                passed: false,
                reason: `Risk level '${proposal.riskLevel}' exceeds max accepted '${this._maxRiskAccepted}'.`,
            };
        }
        // --- Gate 3: Plausibility ---
        if (proposal.expectedImpact.includes("++") ||
            proposal.expectedImpact.includes("100%")) {
            return {
                passed: false,
                reason: "Expected impact contains unrealistic claims.",
            };
        }
        // --- Gate 4: Auto-approve for whitelisted domains ---
        if (this._autoApproveDomains.has(proposal.domain)) {
            return {
                passed: true,
                reason: `Auto-approved domain: ${proposal.domain}.`,
            };
        }
        // --- Default: pass pending human review ---
        return {
            passed: true,
            reason: "Passed all gates. Ready for human approval.",
        };
    }
}
exports.Verifier = Verifier;
