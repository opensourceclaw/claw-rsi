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

import { ImprovementProposal, ProposalDomain } from "./proposer.js";
import { HealthSnapshot } from "./observer.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Result of verifying a single proposal. */
export interface Verdict {
  /** Whether the proposal passed all gates. */
  passed: boolean;
  /** Human-readable reason for the verdict. */
  reason: string;
  /** Optional structured details. */
  details?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Protected domains that cannot be modified by RSI.
// ---------------------------------------------------------------------------

const PROTECTED_DOMAINS: ReadonlySet<ProposalDomain> = new Set<ProposalDomain>();

// ---------------------------------------------------------------------------
// Verifier
// ---------------------------------------------------------------------------

export class Verifier {
  private _autoApproveDomains: Set<ProposalDomain>;
  private _maxRiskAccepted: "low" | "medium" | "high";

  constructor(
    options?: {
      autoApproveDomains?: ProposalDomain[];
      maxRiskAccepted?: "low" | "medium" | "high";
    },
  ) {
    this._autoApproveDomains = new Set(options?.autoApproveDomains ?? []);
    this._maxRiskAccepted = options?.maxRiskAccepted ?? "medium";
  }

  /**
   * Run all verification gates against the proposal.
   *
   * Returns a Verdict with `passed: true` if all gates pass, or `passed: false`
   * with a descriptive reason otherwise.
   */
  verify(
    proposal: ImprovementProposal,
    _snapshot: HealthSnapshot,
  ): Verdict {
    // --- Gate 1: Safety ---
    if (PROTECTED_DOMAINS.has(proposal.domain)) {
      return {
        passed: false,
        reason: `Proposal targets protected domain '${proposal.domain}'.`,
      };
    }

    // --- Gate 2: Risk level ---
    const riskRank: Record<string, number> = { low: 0, medium: 1, high: 2 };
    const maxRank = riskRank[this._maxRiskAccepted] ?? 1;
    const propRank = riskRank[proposal.riskLevel] ?? 2;
    if (propRank > maxRank) {
      return {
        passed: false,
        reason: `Risk level '${proposal.riskLevel}' exceeds max accepted '${this._maxRiskAccepted}'.`,
      };
    }

    // --- Gate 3: Plausibility ---
    if (
      proposal.expectedImpact.includes("++") ||
      proposal.expectedImpact.includes("100%")
    ) {
      return {
        passed: false,
        reason: "Expected impact contains unrealistic claims.",
      };
    }

    // --- Gate 4 (v5.6.0): Regression gate — high-risk proposals must be
    // accompanied by regression tests. Placed BEFORE auto-approve so a
    // whitelisted-domain + high-risk + empty-tests proposal cannot bypass.
    // 运行时防御：类型必填之外，防未来绕过字段必填的 JSON 直灌——
    // declaration undefined 等价空声明（high risk 拒；低风险放行并 warn，不抛异常）。
    const decl = proposal.regressionDeclaration;
    if (decl === undefined || decl === null) {
      const reason =
        `Proposal missing regressionDeclaration (risk=${proposal.riskLevel}). ` +
        (proposal.riskLevel === "high"
          ? "High-risk proposal must be accompanied by regression tests."
          : "Treated as no-touch declaration for low/medium risk.");
      if (proposal.riskLevel === "high") {
        return { passed: false, reason, details: { gate: "regression" } };
      }
      console.warn(`[rsi] verifier: ${reason}`);
    } else if (proposal.riskLevel === "high" && decl.accompaniedTests.length === 0) {
      return {
        passed: false,
        reason:
          `High-risk proposal must be accompanied by regression tests ` +
          `(touchedBehaviors=${decl.touchedBehaviors.length}; accompaniedTests=0).`,
        details: { gate: "regression" },
      };
    }

    // --- Gate 5 (was Gate 4): Auto-approve for whitelisted domains ---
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
