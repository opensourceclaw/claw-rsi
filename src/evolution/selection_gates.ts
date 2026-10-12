/**
 * claw-rsi v6.3.0 (E3) — selection-side gates + DomainGuard.
 *
 * Selection side (design §2.1–2.4, ruling R2): a non-compensatory conjunction of
 *   noise floor (S′ ≥ S★ − δ)  ∧  within-band shaping (c > 0)  ∧  cost (ΔC ≤ β0 + β1·ΔS)
 * — boolean, never folded into a single weighted score (a high S′ cannot buy a
 * cost exemption).
 *
 * DomainGuard (design §2.5, ruling R1): the ModularRSI verification trio
 * (program check + generalization diff review + execution verification) merged
 * into ONE gate with three independently-labelled segments. The gate rejects
 * only on an explicit structural failure (fail-open).
 *
 * Honesty (design §5, no-fabrication): candidate-level S′ / ΔS have no source
 * today (ProposalScorer is unwired — ruling R7); δ has no calibration harness
 * (ruling R3); ΔC has an rsi-native source but no per-candidate record is fed
 * yet. Every gate therefore degrades (fail-open, `degraded: true`) until its
 * source lands — the skeleton is wired so a source wakes the gate by config, not
 * by a code change. Read-only over proposals (GAI red line).
 *
 * design: docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md
 * rulings: inbox/inbox-design-review/friday-designreview-v630-e3-20261012.md
 */

import type { ComponentTag, GateResult, GateSegment } from "./types.js";

// ---------------------------------------------------------------------------
// §4 constant face — all "conservative default, pending data backfill"
// ---------------------------------------------------------------------------

/** S★ — target score the noise floor is measured against. Conservative default, pending data backfill. */
export const SELECTION_S_STAR = 0;

/**
 * δ — noise band. DESIGN constant, NOT a measured value (design §2.2, ruling R3;
 * REPLAY_BETA_* precedent). Conservative default, pending data backfill.
 */
export const NOISE_FLOOR_DELTA = 0.02;

/** Eq.17 gain weight w_s. Conservative default, pending data backfill. */
export const SHAPING_W_S = 1.0;
/** Eq.17 cost weight w_c. Conservative default, pending data backfill. */
export const SHAPING_W_C = 1.0;
/** Eq.17 novelty weight w_n. Conservative default, pending data backfill. */
export const SHAPING_W_N = 1.0;

/**
 * ΔC ≤ β0 + β1·ΔS intercept. DESIGN constant, NOT a measured value (design §1.7,
 * REPLAY_BETA_* precedent). Conservative default, pending data backfill.
 */
export const COST_BETA0 = 0.0;
/** ΔC ≤ β0 + β1·ΔS slope (replay REPLAY_BETA_COST_DEFAULT=0.1 magnitude). Conservative default, pending data backfill. */
export const COST_BETA1 = 0.1;

/**
 * Kstr — structural components whose edits carry novelty ν>0 (design §2.3,
 * ruling R8). `context-management` (the `cog` target) is deliberately excluded ⇒
 * ν≡0, guarding against evolution collapsing onto context-parameter tuning.
 * Conservative default, pending data backfill.
 */
export const STRUCTURAL_NOVELTY_COMPONENTS: readonly ComponentTag[] = [
  "client_tool",
  "skill",
  "memory",
  "subagent",
];

/**
 * Module-scope limit (design §2.6, ruling R6): one candidate mutates a single
 * EvoTarget per round — already type-guaranteed by `EvoProposal.targetModule`.
 * No round-level limit is added. The five-functional-module ↔ ComponentTag
 * mapping is NOT finalized (the three granularities — ModularRSI functional
 * modules / `EvoTarget` / `ComponentTag` — are not equivalent); the authoritative
 * target↔component mapping today is E1's `TARGET_TO_COMPONENT`. Conservative
 * default, pending data backfill.
 */
export const MODULE_SCOPE_WINDOW = 1;

// ---------------------------------------------------------------------------
// Structured reason codes (mirror the E2 leakage reasons)
// ---------------------------------------------------------------------------

export const NOISE_FLOOR_REASON_UNSOURCED = "selection:noise-floor-unsourced";
export const NOISE_FLOOR_REASON_UNCALIBRATED = "selection:noise-floor-uncalibrated";
/** v6.5.0 — δ is a resample-model estimate (synthetic-model noise, NOT observed): still degraded (ruling R1). */
export const NOISE_FLOOR_REASON_RESAMPLE_MODEL = "selection:noise-floor-resample-model";
export const NOISE_FLOOR_REASON_BELOW = "selection:noise-floor-below";
export const SHAPING_REASON_UNSOURCED = "selection:shaping-unsourced";
export const SHAPING_REASON_NONPOSITIVE = "selection:shaping-nonpositive";
export const COST_REASON_UNSOURCED = "selection:cost-unsourced";
export const COST_REASON_OVER_BAND = "selection:cost-over-band";

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

/**
 * v6.3.0 E3 — candidate-level inputs for the three selection gates. No source
 * exists today (design §5); an absent field ⇒ the corresponding gate degrades.
 */
export interface SelectionGateInput {
  /** Edited component (E1 taxonomy) — the ν (novelty) source. */
  component: ComponentTag;
  /** Candidate-level S′. null/undefined ⇒ the noise floor gate degrades (ruling R7). */
  sPrime?: number | null;
  /** Candidate gain ΔS. null/undefined ⇒ the shaping/cost gates degrade. */
  deltaS?: number | null;
  /** Cost change ΔC, rsi-native (host `tokens` else `attempts` — ruling R4). null/undefined ⇒ shaping/cost degrade. */
  deltaC?: number | null;
  /** Whether δ was calibrated on a baseline harness (design §2.2). No harness today ⇒ false. */
  deltaCalibrated?: boolean;
  /**
   * v6.5.0 — runtime δ injected from a calibration record (rulings R1/R5). Absent
   * ⇒ the DESIGN constant `NOISE_FLOOR_DELTA`. Never jittered (β/δ jitter is an
   * illegal perturbation — design §2.4).
   */
  delta?: number | null;
  /**
   * v6.5.0 — δ provenance (ruling R1): "observed" is the only source that clears
   * `degraded`; "resample-model" is synthetic-model noise and keeps `degraded:true`.
   */
  calibrationSource?: "observed" | "resample-model" | null;
}

/**
 * v6.3.0 E3 — DomainGuard segment inputs. An absent field ⇒ that segment is
 * skipped and marked degraded (fail-open, never fabricated).
 */
export interface DomainGuardInput {
  /** Program check: the candidate diff parses/compiles. No dedicated source today. */
  programCheckPassed?: boolean | null;
  /** Generalization diff review (CrossProjectValidator diff-level upgrade — ruling R5, unwired today). */
  generalizationPassed?: boolean | null;
  /** Execution verification on a live harness. No live harness today (design §1.4). */
  executionPassed?: boolean | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isFiniteNumber(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

/** ν: true when the edited component is structural (∈ Kstr), else false. */
export function isStructuralNovelty(component: ComponentTag): boolean {
  return (STRUCTURAL_NOVELTY_COMPONENTS as readonly string[]).includes(component);
}

/**
 * Resolve ΔC from an acceptance-cost-like record (ruling R4): prefer the
 * host-written `tokens` when present, else fall back to `attempts` (rsi-native).
 * No record / no numeric field ⇒ null (no fabrication).
 */
export function resolveCostDelta(
  cost: { tokens?: number | null; attempts?: number | null } | null | undefined,
): number | null {
  if (cost == null) return null;
  if (isFiniteNumber(cost.tokens)) return cost.tokens;
  if (isFiniteNumber(cost.attempts)) return cost.attempts;
  return null;
}

// ---------------------------------------------------------------------------
// Selection-side gates (design §2.1–2.4)
// ---------------------------------------------------------------------------

/**
 * Noise floor gate (design §2.1/§2.2). `floor(S′ ≥ S★ − δ)`.
 *  - no S′ source ⇒ skipped-degraded (fail-open, never fabricate a candidate score);
 *  - S′ present ⇒ verdict produced with δ, marked `degraded` until an OBSERVED
 *    calibration record exists (ruling R1/R3).
 *
 * v6.5.0 (ruling R1 three-tier δ honesty): `delta` defaults to the DESIGN constant
 * and may be injected from a calibration record; `calibrationSource` distinguishes
 * a resample-model δ (synthetic-model noise ⇒ still degraded, reason
 * RESAMPLE-MODEL) from the DESIGN fallback (UNCALIBRATED). Only `deltaCalibrated`
 * (set for an observed source) clears `degraded`. Defaults keep E3 byte-identical.
 */
export function noiseFloorGate(
  sPrime: number | null | undefined,
  deltaCalibrated = false,
  delta: number = NOISE_FLOOR_DELTA,
  calibrationSource?: "observed" | "resample-model" | null,
): GateResult {
  if (!isFiniteNumber(sPrime)) {
    return { gate: "noiseFloor", passed: true, reason: NOISE_FLOOR_REASON_UNSOURCED, degraded: true };
  }
  const floor = SELECTION_S_STAR - delta;
  if (sPrime < floor) {
    return { gate: "noiseFloor", passed: false, reason: NOISE_FLOOR_REASON_BELOW, degraded: !deltaCalibrated };
  }
  const reason = deltaCalibrated
    ? "Noise floor passed."
    : calibrationSource === "resample-model"
      ? NOISE_FLOOR_REASON_RESAMPLE_MODEL
      : NOISE_FLOOR_REASON_UNCALIBRATED;
  return { gate: "noiseFloor", passed: true, reason, degraded: !deltaCalibrated };
}

/**
 * Within-band shaping gate (design §2.3, Eq.17). `c = [w_s·ΔS − w_c·ΔC + w_n·ν > 0]`.
 * Requires both ΔS and ΔC sources; an absent either ⇒ skipped-degraded.
 * `novelty` is 1 for a structural component (∈ Kstr), else 0.
 */
export function shapingGate(
  deltaS: number | null | undefined,
  deltaC: number | null | undefined,
  novelty: number,
): GateResult {
  if (!isFiniteNumber(deltaS) || !isFiniteNumber(deltaC)) {
    return { gate: "shaping", passed: true, reason: SHAPING_REASON_UNSOURCED, degraded: true };
  }
  const score = SHAPING_W_S * deltaS - SHAPING_W_C * deltaC + SHAPING_W_N * novelty;
  if (score <= 0) {
    return { gate: "shaping", passed: false, reason: SHAPING_REASON_NONPOSITIVE, degraded: false };
  }
  return { gate: "shaping", passed: true, reason: "Within-band shaping score positive.", degraded: false };
}

/**
 * Over-band cost gate (design §2.4). `ΔC ≤ β0 + β1·ΔS`.
 * Requires both ΔC and ΔS sources; an absent either ⇒ skipped-degraded (never
 * estimate policy-token cost — design §1.5).
 */
export function costGate(
  deltaC: number | null | undefined,
  deltaS: number | null | undefined,
): GateResult {
  if (!isFiniteNumber(deltaC) || !isFiniteNumber(deltaS)) {
    return { gate: "cost", passed: true, reason: COST_REASON_UNSOURCED, degraded: true };
  }
  const band = COST_BETA0 + COST_BETA1 * deltaS;
  if (deltaC > band) {
    return { gate: "cost", passed: false, reason: COST_REASON_OVER_BAND, degraded: false };
  }
  // β0/β1 are DESIGN constants, not measured ⇒ the pass is provisional
  // (never auto-admitted — design §2.4, REPLAY_BETA_* discipline).
  return { gate: "cost", passed: true, reason: "Cost within band.", degraded: false, provisional: true };
}

/**
 * Evaluate the three selection-side gates as an ordered, non-compensatory
 * conjunction (design §2.1). Returns one GateResult per gate so a caller can see
 * each independent veto.
 */
export function evaluateSelectionGates(input: SelectionGateInput): GateResult[] {
  const novelty = isStructuralNovelty(input.component) ? 1 : 0;
  return [
    noiseFloorGate(
      input.sPrime,
      input.deltaCalibrated ?? false,
      isFiniteNumber(input.delta) ? input.delta : NOISE_FLOOR_DELTA,
      input.calibrationSource ?? null,
    ),
    shapingGate(input.deltaS, input.deltaC, novelty),
    costGate(input.deltaC, input.deltaS),
  ];
}

// ---------------------------------------------------------------------------
// DomainGuard (design §2.5, ruling R1)
// ---------------------------------------------------------------------------

function domainSegment(
  name: string,
  value: boolean | null | undefined,
  degradedDetail: string,
): GateSegment {
  if (value === true) return { name, status: "pass", detail: `${name} passed.` };
  if (value === false) return { name, status: "fail", detail: `${name} failed.` };
  return { name, status: "skipped-degraded", detail: degradedDetail };
}

/**
 * Evaluate DomainGuard as a single gate with three segments. Rejects only on an
 * explicit structural failure (fail-open); a segment with no source is skipped
 * and marked degraded. Read-only over the proposal (GAI red line).
 */
export function evaluateDomainGuard(input: DomainGuardInput): GateResult {
  const segments: GateSegment[] = [
    domainSegment("programCheck", input.programCheckPassed, "no program-check source (degraded)."),
    domainSegment(
      "generalizationReview",
      input.generalizationPassed,
      "CrossProjectValidator not wired (degraded, ruling R5).",
    ),
    domainSegment("executionVerification", input.executionPassed, "no live harness (degraded)."),
  ];
  const failed = segments.find((s) => s.status === "fail");
  const degraded = segments.some((s) => s.status === "skipped-degraded");
  if (failed !== undefined) {
    return {
      gate: "domainGuard",
      passed: false,
      reason: `domainGuard:${failed.name}`,
      segments,
      degraded,
    };
  }
  return {
    gate: "domainGuard",
    passed: true,
    reason: degraded ? "DomainGuard passed (segments degraded)." : "DomainGuard passed.",
    segments,
    degraded,
  };
}
