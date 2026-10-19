/**
 * ProposalValidator — 3-gate validation for evolution proposals.
 *
 * Gates:
 *   1. Safety      — reject protected targets or high-risk destructive actions
 *   2. Plausibility — reject unrealistic improvements or thin rationale
 *   3. Governance  — dynamic claw-gov gate (graceful pass if unavailable)
 */

import type {
  EvoProposal,
  EvoTarget,
  EvoAction,
  GateResult,
  GateSegment,
  ValidationResult,
} from "./types.js";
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
// probe-contrast P4 — delivery-form contract (three hard-reject rules)
// ---------------------------------------------------------------------------

/**
 * probe-contrast P4 — an on-demand delivery form must declare when it fires.
 * An always-on prose directive is unconditional, so it needs no trigger line.
 */
export const FORM_CONTRACT_REASON_TRIGGER = "formContract:missing-trigger";

/**
 * probe-contrast P4 — an always-on prose directive is constant; a template
 * placeholder in its text means it cannot be resolved when injected every turn.
 */
export const FORM_CONTRACT_REASON_TEMPLATE = "formContract:always-on-template";

/** probe-contrast P4 — every referenced script must be attached to the proposal. */
export const FORM_CONTRACT_REASON_SCRIPT = "formContract:missing-attached-script";

/**
 * probe-contrast P4 — placeholder markers an always-on (constant) directive must
 * not carry. Deliberately excludes a bare `[tag]` prefix, which the generator
 * uses as a target label rather than a per-invocation placeholder.
 */
export const ALWAYS_ON_TEMPLATE_MARKERS: readonly string[] = ["{{", "${"];

// ---------------------------------------------------------------------------
// evaluatorImmutability — protected surface (plan C, Harness-RSI §2/§6.5)
// ---------------------------------------------------------------------------

/** Plan C — hard rejection: the proposal edits the evaluator itself. */
export const EVALUATOR_IMMUNITY_REASON_SURFACE = "evaluatorImmunity:protected-surface";

/** Plan C — sanctioned exception: routed to a human ruling, never auto-adopted. */
export const EVALUATOR_IMMUNITY_REASON_HUMAN = "evaluatorImmunity:requires-human-ruling";

/**
 * Plan C — default protected surfaces (explicit, reviewable config list): the
 * measure runner, the effect threshold, and the acceptance-criteria definition.
 * A proposal that touches one may not be auto-adopted.
 */
export const EVALUATOR_PROTECTED_SURFACES_DEFAULT: readonly string[] = [
  "src/sandbox/measure-runner.ts",
  "src/effect-tracker.ts",
  "src/replay/acceptance-score.ts",
];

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
  /**
   * Plan C — protected evaluator surfaces (default
   * EVALUATOR_PROTECTED_SURFACES_DEFAULT). A proposal whose `touchedSurfaces`
   * intersects this list is hard-rejected unless it carries
   * `requiresHumanRuling` (then it is routed to the human ruling bucket).
   */
  protectedSurfaces?: readonly string[];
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
  /**
   * probe-contrast P4 — enable the delivery-form contract gate (three hard-reject
   * rules). Default false: a legacy proposal (no form/scripts) is unaffected and
   * `gates[]` is identical to the pre-P4 array.
   */
  formContractEnabled?: boolean;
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
      protectedSurfaces: config?.protectedSurfaces ?? EVALUATOR_PROTECTED_SURFACES_DEFAULT,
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
    // Plan C — evaluatorImmutability is checked FIRST and emitted only when the
    // proposal actually touches a protected surface. An untouched proposal keeps
    // the exact pre-C `gates[]` array (existing goldens unchanged).
    const immunity = this._evaluatorImmutabilityGate(proposal);
    if (immunity !== null) gates.push(immunity);
    if (opts?.leakageEnabled) gates.push(this._leakageGate(proposal));
    if (opts?.domainGuardEnabled) gates.push(this._domainGuardGate(proposal, opts));
    if (opts?.selectionGatesEnabled) gates.push(...this._selectionGates(proposal, opts));
    if (opts?.formContractEnabled) gates.push(this._formContractGate(proposal));
    gates.push(
      this._safetyGate(proposal),
      this._plausibilityGate(proposal),
      this._governanceGate(proposal),
    );

    const passed = gates.every((g) => g.passed);
    const humanRuling = immunity !== null && proposal.requiresHumanRuling === true;

    return {
      proposalId: proposal.id,
      passed,
      gates,
      timestamp: Date.now(),
      ...(humanRuling ? { requiresHumanRuling: true as const } : {}),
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

  /**
   * probe-contrast P4 (plan-draft §P4) — the delivery-form contract, three
   * hard-reject rules as one gate with three segments. Structural and fail-open:
   * a rule fires only on an explicit structural defect; a proposal that declares
   * no form/scripts degrades every segment (never fabricated as failing).
   *
   *   1. triggerLine    — an on-demand form without a trigger line is rejected;
   *   2. alwaysOnTemplate — an always-on directive carrying a template placeholder;
   *   3. attachedScripts — a referenced script that was not attached.
   */
  private _formContractGate(proposal: EvoProposal): GateResult {
    const segments: GateSegment[] = [
      this._triggerLineSegment(proposal),
      this._alwaysOnTemplateSegment(proposal),
      this._attachedScriptsSegment(proposal),
    ];

    const failed = segments.find((s) => s.status === "fail");
    const degraded = segments.every((s) => s.status === "skipped-degraded");

    return {
      gate: "formContract",
      passed: failed === undefined,
      reason: failed?.detail ?? "Form contract gate passed.",
      segments,
      degraded,
    };
  }

  private _triggerLineSegment(proposal: EvoProposal): GateSegment {
    if (proposal.form === undefined) {
      return { name: "triggerLine", status: "skipped-degraded", detail: "no delivery form declared" };
    }
    if (proposal.form === "always-on-prose") {
      return { name: "triggerLine", status: "pass", detail: "always-on form needs no trigger line" };
    }
    const trigger = proposal.triggerLine;
    if (trigger === undefined || trigger.trim().length === 0) {
      return {
        name: "triggerLine",
        status: "fail",
        detail: `${FORM_CONTRACT_REASON_TRIGGER}: on-demand form "${proposal.form}" has no trigger line`,
      };
    }
    return { name: "triggerLine", status: "pass", detail: "on-demand form declares a trigger line" };
  }

  private _alwaysOnTemplateSegment(proposal: EvoProposal): GateSegment {
    if (proposal.form !== "always-on-prose") {
      return { name: "alwaysOnTemplate", status: "skipped-degraded", detail: "not an always-on form" };
    }
    const hit = ALWAYS_ON_TEMPLATE_MARKERS.find((m) => proposal.rationale.includes(m));
    if (hit !== undefined) {
      return {
        name: "alwaysOnTemplate",
        status: "fail",
        detail: `${FORM_CONTRACT_REASON_TEMPLATE}: always-on directive carries template placeholder "${hit}"`,
      };
    }
    return { name: "alwaysOnTemplate", status: "pass", detail: "always-on directive is constant" };
  }

  private _attachedScriptsSegment(proposal: EvoProposal): GateSegment {
    const referenced = proposal.referencedScripts ?? [];
    if (referenced.length === 0) {
      return { name: "attachedScripts", status: "skipped-degraded", detail: "no referenced scripts" };
    }
    const attached = new Set(proposal.attachedScripts ?? []);
    const missing = referenced.filter((s) => !attached.has(s));
    if (missing.length > 0) {
      return {
        name: "attachedScripts",
        status: "fail",
        detail: `${FORM_CONTRACT_REASON_SCRIPT}: referenced script not attached (${missing.join(", ")})`,
      };
    }
    return { name: "attachedScripts", status: "pass", detail: "all referenced scripts attached" };
  }

  /**
   * Plan C (Harness-RSI §2/§6.5) — the evaluatorImmutability gate. A proposal
   * that edits the evaluator itself (measure runner, effect threshold,
   * acceptance-criteria definition) may not be auto-adopted: it is hard-rejected.
   * The sanctioned exception is explicit — `requiresHumanRuling` proposes the
   * same edit but stops at the human ruling bucket, never the automatic one.
   *
   * Returns null when no protected surface is touched — the gate is then ABSENT
   * from `gates[]` (additive-absent; legacy proposals are byte-identical).
   */
  private _evaluatorImmutabilityGate(proposal: EvoProposal): GateResult | null {
    const hit = this._protectedSurfaceHit(proposal);
    if (hit === undefined) return null;
    const human = proposal.requiresHumanRuling === true;
    return {
      gate: "evaluatorImmutability",
      passed: false,
      reason: human
        ? `${EVALUATOR_IMMUNITY_REASON_HUMAN}: ${hit}`
        : `${EVALUATOR_IMMUNITY_REASON_SURFACE}: ${hit}`,
    };
  }

  /** First protected surface hit by a touched path/dir (path-prefix aware). */
  private _protectedSurfaceHit(proposal: EvoProposal): string | undefined {
    const touched = proposal.touchedSurfaces ?? [];
    if (touched.length === 0) return undefined;
    const norm = (s: string): string => s.trim().replace(/^\.\//, "");
    for (const t of touched) {
      const nt = norm(t);
      if (nt.length === 0) continue;
      const hit = this._config.protectedSurfaces.find((p) => {
        const np = norm(p);
        return nt === np || nt.startsWith(`${np}/`) || np.startsWith(`${nt}/`);
      });
      if (hit !== undefined) return hit;
    }
    return undefined;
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
