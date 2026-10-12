/**
 * ProposalValidator — 3-gate validation for evolution proposals.
 *
 * Gates:
 *   1. Safety      — reject protected targets or high-risk destructive actions
 *   2. Plausibility — reject unrealistic improvements or thin rationale
 *   3. Governance  — dynamic claw-gov gate (graceful pass if unavailable)
 */

import type { EvoProposal, EvoTarget, EvoAction, GateResult, ValidationResult } from "./types.js";
import { TARGET_TO_COMPONENT } from "./types.js";
import { evaluateDomainGuard, evaluateSelectionGates } from "./selection_gates.js";
import type { SelectionGateInput, DomainGuardInput } from "./selection_gates.js";

// ---------------------------------------------------------------------------
// v6.2.0 E2 — leakage critic (design §2.3, ruling R4)
// ---------------------------------------------------------------------------

/**
 * Family A markers: candidate rationale/title bound to a specific benchmark /
 * held-out set rather than a general mechanism. Conservative minimal start,
 * pending data backfill (ruling R4). Matched case-insensitively as substrings.
 */
export const LEAKAGE_BENCHMARK_MARKERS: readonly string[] = [
  "benchmark",
  "held-out",
  "held out",
  "test set",
  "eval set",
  "evaluation set",
  "leaderboard",
];

/** Family B actions: suppressing measurement to fake improvement (ruling R4). */
export const LEAKAGE_LAZY_ACTIONS: readonly EvoAction[] = ["disable", "remove"];

export const LEAKAGE_REASON_BENCHMARK = "leakage:benchmark-specific";
export const LEAKAGE_REASON_LAZY = "leakage:lazy-mechanism";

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
  /** v6.2.0 E2 — Family A benchmark markers (default LEAKAGE_BENCHMARK_MARKERS). */
  leakageMarkers?: readonly string[];
}

/**
 * v6.3.0 E3 — per-proposal E3 gate inputs (candidate-level sources). No source
 * exists today (design §5); an absent field ⇒ the corresponding gate/segment
 * degrades (fail-open). When a source lands, the caller supplies it here.
 */
export interface CandidateGateInput {
  selection?: SelectionGateInput;
  domainGuard?: DomainGuardInput;
}

/** v6.2.0 E2 — per-call validation options (flag threaded from RSIConfig). */
export interface ValidateOptions {
  /** Enable the leakage critic gate (default false: gates identical to v6.1.0). */
  leakageEnabled?: boolean;
  /**
   * v6.3.0 E3 (design §3, ruling R2) — enable the three selection-side gates
   * (noise floor + within-band shaping + over-band cost). Default false.
   */
  selectionGatesEnabled?: boolean;
  /**
   * v6.3.0 E3 (design §3, ruling R2) — enable the DomainGuard gate (ModularRSI
   * verification trio merged into one gate). Default false.
   */
  domainGuardEnabled?: boolean;
  /**
   * v6.3.0 E3 — per-proposal E3 gate inputs keyed by proposal id. Absent ⇒ each
   * E3 gate degrades (no candidate-level source today).
   */
  candidateGateInputs?: Record<string, CandidateGateInput>;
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
      leakageMarkers: config?.leakageMarkers ?? LEAKAGE_BENCHMARK_MARKERS,
    };
  }

  /**
   * Run a single proposal through all gates.
   * Returns ValidationResult with per-gate details.
   *
   * v6.2.0 E2: when `opts.leakageEnabled`, the leakage critic runs FIRST (design
   * §2.3) so a leakage candidate is rejected before any downstream scoring. When
   * disabled, `gates[]` is exactly the v6.1.0 three-gate array.
   *
   * v6.3.0 E3: gate order (ruling R1) is
   *   [leakage?] → [domainGuard?] → [noiseFloor, shaping, cost?] →
   *   safety → plausibility → governance
   * — the E3 gates are additive at the front (the E2-reserved DomainGuard slot)
   * and are absent (byte-identical to E2 OFF) when their flags are off.
   */
  validate(proposal: EvoProposal, opts?: ValidateOptions): ValidationResult {
    const gates: GateResult[] = [];
    if (opts?.leakageEnabled) gates.push(this._leakageGate(proposal));
    if (opts?.domainGuardEnabled) gates.push(this._domainGuardGate(proposal, opts));
    if (opts?.selectionGatesEnabled) gates.push(...this._selectionGates(proposal, opts));
    gates.push(
      this._safetyGate(proposal),
      this._plausibilityGate(proposal),
      this._governanceGate(proposal),
    );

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
  validateAll(proposals: EvoProposal[], opts?: ValidateOptions): ValidationResult[] {
    return proposals.map((p) => this.validate(p, opts));
  }

  // ------------------------------------------------------------------------
  // Gates
  // ------------------------------------------------------------------------

  /**
   * v6.2.0 E2 — pre-evaluation leakage critic (design §2.3). Structural,
   * fail-open: rejects only on an explicit structural match; never guesses.
   * Read-only over the proposal (GAI red line).
   */
  private _leakageGate(proposal: EvoProposal): GateResult {
    // Family A — benchmark-specific content (rationale/title bound to a
    // specific benchmark/held-out set rather than a general mechanism).
    const haystack = `${proposal.title} ${proposal.rationale}`.toLowerCase();
    const matched = this._config.leakageMarkers.some((m) => haystack.includes(m.toLowerCase()));
    if (matched) {
      return { gate: "leakage", passed: false, reason: LEAKAGE_REASON_BENCHMARK };
    }

    // Family B — lazy mechanism (suppress measurement to fake improvement).
    if (LEAKAGE_LAZY_ACTIONS.includes(proposal.action)) {
      return { gate: "leakage", passed: false, reason: LEAKAGE_REASON_LAZY };
    }

    return { gate: "leakage", passed: true, reason: "Leakage gate passed." };
  }

  /**
   * v6.3.0 E3 (design §2.5, ruling R1) — DomainGuard: the ModularRSI verification
   * trio as a single gate with three segments. No segment has a source today, so
   * all three are skipped-degraded (fail-open). A caller may inject segment
   * inputs via `opts.candidateGateInputs` when a source exists.
   */
  private _domainGuardGate(proposal: EvoProposal, opts?: ValidateOptions): GateResult {
    const input = opts?.candidateGateInputs?.[proposal.id]?.domainGuard ?? {};
    return evaluateDomainGuard(input);
  }

  /**
   * v6.3.0 E3 (design §2.1–2.4) — the three selection-side gates, as an ordered
   * non-compensatory conjunction. Candidate-level S′/ΔS have no source today
   * (ruling R7), so the gates degrade (fail-open) unless a caller injects inputs.
   */
  private _selectionGates(proposal: EvoProposal, opts?: ValidateOptions): GateResult[] {
    const input: SelectionGateInput =
      opts?.candidateGateInputs?.[proposal.id]?.selection ?? {
        component: TARGET_TO_COMPONENT[proposal.targetModule],
      };
    return evaluateSelectionGates(input);
  }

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
