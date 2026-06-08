/**
 * ProposalValidator — 3-gate validation for evolution proposals.
 *
 * Gates:
 *   1. Safety      — reject protected targets or high-risk destructive actions
 *   2. Plausibility — reject unrealistic improvements or thin rationale
 *   3. Governance  — dynamic claw-gov gate (graceful pass if unavailable)
 */

import type { EvoProposal, EvoTarget, EvoAction, GateResult, ValidationResult } from "./types.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ValidatorConfig {
  /** Targets that are always rejected (default: ["protocol"]). */
  protectedTargets?: EvoTarget[];
  /** Maximum allowed improvement ratio (default 0.5 = 50%). */
  maxImprovementRatio?: number;
  /** Whether to attempt claw-gov governance gate (default true). */
  governanceEnabled?: boolean;
}

// ---------------------------------------------------------------------------
// ProposalValidator
// ---------------------------------------------------------------------------

export class ProposalValidator {
  private _config: Required<ValidatorConfig>;

  constructor(config?: ValidatorConfig) {
    this._config = {
      protectedTargets: config?.protectedTargets ?? ["protocol"],
      maxImprovementRatio: config?.maxImprovementRatio ?? 0.5,
      governanceEnabled: config?.governanceEnabled ?? true,
    };
  }

  /**
   * Run a single proposal through all gates.
   * Returns ValidationResult with per-gate details.
   */
  validate(proposal: EvoProposal): ValidationResult {
    const gates: GateResult[] = [
      this._safetyGate(proposal),
      this._plausibilityGate(proposal),
      this._governanceGate(proposal),
    ];

    const passed = gates.every((g) => g.passed);

    return {
      proposalId: proposal.id,
      passed,
      gates,
      timestamp: Date.now(),
    };
  }

  /**
   * Batch-validate proposals.
   */
  validateAll(proposals: EvoProposal[]): ValidationResult[] {
    return proposals.map((p) => this.validate(p));
  }

  // ------------------------------------------------------------------------
  // Gates
  // ------------------------------------------------------------------------

  private _safetyGate(proposal: EvoProposal): GateResult {
    // Reject protected targets
    if (this._config.protectedTargets.includes(proposal.targetModule)) {
      return {
        gate: "safety",
        passed: false,
        reason: `Target "${proposal.targetModule}" is protected from auto-evolution.`,
      };
    }

    // Reject high-risk destructive actions
    if (proposal.risk === "high" && proposal.action === "replace") {
      return {
        gate: "safety",
        passed: false,
        reason: 'High-risk "replace" action blocked by safety gate.',
      };
    }

    return {
      gate: "safety",
      passed: true,
      reason: "Safety gate passed.",
    };
  }

  private _plausibilityGate(proposal: EvoProposal): GateResult {
    // Reject empty / too-short rationale
    if (!proposal.rationale || proposal.rationale.trim().length < 10) {
      return {
        gate: "plausibility",
        passed: false,
        reason: "Rationale is too short or empty.",
      };
    }

    // Reject unrealistic improvement ratio
    const ratio =
      proposal.currentValue > 0
        ? (proposal.expectedValue - proposal.currentValue) / proposal.currentValue
        : proposal.expectedValue;

    if (ratio > this._config.maxImprovementRatio) {
      return {
        gate: "plausibility",
        passed: false,
        reason: `Improvement ratio ${(ratio * 100).toFixed(0)}% exceeds maximum ${(this._config.maxImprovementRatio * 100).toFixed(0)}%.`,
      };
    }

    return {
      gate: "plausibility",
      passed: true,
      reason: "Plausibility gate passed.",
    };
  }

  private _governanceGate(proposal: EvoProposal): GateResult {
    if (!this._config.governanceEnabled) {
      return {
        gate: "governance",
        passed: true,
        reason: "Governance gate disabled.",
      };
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const gov = require("claw-gov");
      if (typeof gov.governAction !== "function") {
        return {
          gate: "governance",
          passed: true,
          reason: "claw-gov loaded but governAction is not available. Gate passes gracefully.",
        };
      }

      const govAction = {
        type: proposal.action,
        target: proposal.targetModule,
        risk: proposal.risk,
        rationale: proposal.rationale,
      };

      const decision = gov.governAction(govAction);

      if (decision && decision.approved === false) {
        return {
          gate: "governance",
          passed: false,
          reason: decision.reason ?? "Rejected by governance.",
        };
      }

      return {
        gate: "governance",
        passed: true,
        reason: "Governance gate passed.",
      };
    } catch {
      // claw-gov not available — graceful pass
      return {
        gate: "governance",
        passed: true,
        reason: "claw-gov not available — gate passes gracefully.",
      };
    }
  }
}

export type { EvoTarget, EvoAction };
export type { GateResult, ValidationResult, EvoProposal };
