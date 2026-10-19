/**
 * claw-rsi — Sandbox admission judgment (Harness-RSI 2610.18813 §4.2 absorption,
 * plan A: "准入证据独立性 + 负上界规则").
 *
 * The measure loop turns a candidate's before/after pair into a named behavior
 * contrast (probe-contrast P1). That contrast is a RECORD. This module adds an
 * ADMISSION JUDGMENT on top of it — a marking face, not a new effect verdict:
 *
 *   bound = Δ̂ + √( 2 · ln(K·T / δ) / m )
 *
 * A candidate is `admissible` ONLY when this (Hoeffding) upper bound is strictly
 * NEGATIVE — i.e. the paired difference is reliably negative, with the search
 * budget (K·T candidates) and the failure budget δ accounted for. A positive or
 * zero bound ⇒ `admissible:false`; the record is retained, only annotated.
 *
 * Direction convention (load-bearing): Δ̂ is the paired difference on the
 * primary metric in its LOSS direction — `candidate − reference` on a metric
 * where LOWER is better (default `failed`, the regression count). A candidate
 * that reliably REDUCES the loss has a negative Δ̂ and can clear the bound; a
 * candidate whose loss rose (Δ̂ > 0) can never be admitted. This is the plan's
 * "负上界准入" rule verbatim (paired diff positive ⇒ not admitted).
 *
 * Freshness (plan A.2): the m validation samples backing Δ̂ must be measured
 * separately from the candidate's construction — the `validationSource` names
 * the post-construction measurement and the construction source it is
 * independent of, so the provenance is auditable.
 *
 * This module is PURE and additive: it never changes an existing effect verdict.
 */

/** The single admission rule implemented today. */
export const ADMISSION_RULE = "paired-hoeffding" as const;

/** δ — failure-probability budget for the Hoeffding bound (conservative default). */
export const ADMISSION_DELTA_DEFAULT = 0.05;
/** K — per-round candidate cap (mirrors MEASURE_MAX_CANDIDATES_DEFAULT). */
export const ADMISSION_CANDIDATES_PER_CYCLE_DEFAULT = 3;
/** T — rounds in the horizon (conservative: a single round). */
export const ADMISSION_ROUNDS_DEFAULT = 1;
/** m — fresh validation samples backing Δ̂ (conservative: one measured pair). */
export const ADMISSION_VALIDATION_SAMPLES_DEFAULT = 1;
/** Primary metric Δ̂ is computed on, in its loss direction (lower is better). */
export const ADMISSION_PRIMARY_METRIC_DEFAULT = "failed";

export interface AdmissionConfig {
  /** δ — failure-probability budget. */
  delta: number;
  /** K — per-round candidate cap. */
  candidatesPerCycle: number;
  /** T — rounds in the horizon. */
  rounds: number;
  /** m — fresh validation samples backing the paired difference. */
  validationSamples: number;
  /** Primary metric (loss direction) the paired difference is computed on. */
  primaryMetric: string;
}

export const ADMISSION_CONFIG_DEFAULT: AdmissionConfig = {
  delta: ADMISSION_DELTA_DEFAULT,
  candidatesPerCycle: ADMISSION_CANDIDATES_PER_CYCLE_DEFAULT,
  rounds: ADMISSION_ROUNDS_DEFAULT,
  validationSamples: ADMISSION_VALIDATION_SAMPLES_DEFAULT,
  primaryMetric: ADMISSION_PRIMARY_METRIC_DEFAULT,
};

/** The admission judgment attached to a behavior contrast (auditable). */
export interface AdmissionResult {
  rule: typeof ADMISSION_RULE;
  /** Δ̂ — the paired difference on the primary metric (loss direction). */
  deltaHat: number;
  /** Δ̂ + √(2·ln(K·T/δ)/m). `+∞` when no validation sample backs it (never fabricated). */
  bound: number;
  /** True iff `bound < 0` (a reliably negative upper bound). */
  admissible: boolean;
  /** Post-construction measurement source, plus the construction source it is independent of. */
  validationSource: string;
  /** δ used (echoed for the ledger — "which rule, which tasks, which budgets"). */
  delta: number;
  /** m used. */
  m: number;
}

/**
 * Hoeffding upper bound `Δ̂ + √(2·ln(kt/δ)/m)`. With no validation sample
 * (m ≤ 0) the bound is `+∞` — a candidate cannot be admitted without evidence.
 */
export function hoeffdingUpperBound(deltaHat: number, m: number, kt: number, delta: number): number {
  if (!(m > 0)) return Number.POSITIVE_INFINITY;
  return deltaHat + Math.sqrt((2 * Math.log(kt / delta)) / m);
}

export interface EvaluateAdmissionInput {
  /** Δ̂ — paired difference on the primary metric (loss direction). */
  deltaHat: number;
  /** The post-construction measurement source backing Δ̂. */
  validationSource: string;
  config?: Partial<AdmissionConfig>;
}

/** Evaluate the admission judgment. Pure; never throws on a well-formed input. */
export function evaluateAdmission(input: EvaluateAdmissionInput): AdmissionResult {
  const config: AdmissionConfig = { ...ADMISSION_CONFIG_DEFAULT, ...input.config };
  const kt = config.candidatesPerCycle * config.rounds;
  const bound = hoeffdingUpperBound(input.deltaHat, config.validationSamples, kt, config.delta);
  return {
    rule: ADMISSION_RULE,
    deltaHat: input.deltaHat,
    bound,
    admissible: bound < 0,
    validationSource: input.validationSource,
    delta: config.delta,
    m: config.validationSamples,
  };
}

/**
 * The construction source of a candidate (where it was authored), the surface
 * the fresh validation source must be independent of (plan A.2).
 */
export function candidateConstructionSource(authoredBy: string, proposalId: string): string {
  return `candidate-authored:${authoredBy}:${proposalId}`;
}

/**
 * A fresh, post-construction validation source. It names BOTH the measurement
 * that produced Δ̂ and the construction source it is independent of, so the
 * contrast provenance makes the independence assumption auditable.
 */
export function freshValidationSource(runId: string, constructionSource: string): string {
  return `sandbox-measured-pair:${runId} (fresh, independent of ${constructionSource})`;
}

/**
 * Paired difference on the primary metric in its loss direction:
 * `candidate − reference` (lower is better). Returns `null` when either side
 * lacks the metric — no source, so no fabricated difference.
 */
export function pairedDelta(
  reference: Record<string, number>,
  candidate: Record<string, number>,
  metric: string,
): number | null {
  const r = reference[metric];
  const c = candidate[metric];
  if (typeof r !== "number" || typeof c !== "number") return null;
  return c - r;
}
