/**
 * claw-rsi v6.4.0 E4 — structure pruning (report plane only).
 *
 * Design: docs/design/v6.4.0-e4-pruning-directed-exploration-design.md (APPROVED;
 * rulings R1–R7). A target becomes a pruning *suggestion* when its pruning window
 * holds at least `PRUNE_MIN_SAMPLES` effect records and none of them shows a
 * positive primary-key gain. Suggestions are REPORTED to the proposer — this
 * module never deletes anything (no deletion execution path exists; GAI read-only,
 * ruling R4 route 1: the independent report channel).
 *
 * No-fabrication (design §5): no history source ⇒ no suggestion; too few samples
 * ⇒ not eligible (never "fabricate an absence of evidence"). Targets with no
 * effect records are left to the E2 exploration reserve (symmetric discipline,
 * ruling R7).
 */

import { EVO_TARGETS, TARGET_TO_COMPONENT } from "./types.js";
import type { EvoTarget, PruningGainSummary, PruningSuggestion } from "./types.js";
import { SCORE_DELTA_PRIMARY_KEYS } from "../interop/cycle-evidence.js";

// ---------------------------------------------------------------------------
// v6.4.0 E4 — pruning constants (design §4; conservative defaults, pending data
// backfill). Centralized surface; do not scatter these values.
// ---------------------------------------------------------------------------

/** Pruning window: max most-recent effect records inspected per target. Conservative default, pending data backfill. */
export const PRUNE_WINDOW = 10;
/** Sample floor m — eligibility requires ≥ m effect records in the window (fewer ⇒ not eligible, never guess). Conservative default, pending data backfill. */
export const PRUNE_MIN_SAMPLES = 3;
/** Positive-gain threshold ε on a primary-key delta (delta > ε ⇒ positive gain). Conservative default, pending data backfill. */
export const PRUNE_GAIN_EPS = 0.0;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Minimal structural view of a history record (avoids importing history-store;
 * a `HistoryRecord` is assignable to this).
 */
export interface PruningRecordView {
  proposalId: string;
  effect: { effect: "improved" | "regressed" | "neutral"; delta?: Record<string, number> } | null;
}

export interface PruningInput {
  target: EvoTarget;
  /** History records for this target (any order; oldest-first assumed). */
  records: readonly PruningRecordView[];
  /** True when the target is in the current E2 exploration-reserve set (ruling R3 suppression). */
  suppressed?: boolean;
}

// ---------------------------------------------------------------------------
// Pure functions
// ---------------------------------------------------------------------------

/**
 * Positive gain (design §2.1, ruling R1): the record is labelled "improved", or
 * any primary-key delta exceeds ε. Conservative — any hint of gain blocks a
 * pruning suggestion.
 */
export function isPositiveGain(rec: PruningRecordView): boolean {
  const eff = rec.effect;
  if (eff == null) return false;
  if (eff.effect === "improved") return true;
  const delta = eff.delta;
  if (delta == null) return false;
  for (const key of SCORE_DELTA_PRIMARY_KEYS) {
    const value = delta[key];
    if (typeof value === "number" && Number.isFinite(value) && value > PRUNE_GAIN_EPS) return true;
  }
  return false;
}

/** Gain summary over the window (ruling R2). `maxPrimaryDelta` is null when no delta source (never fabricated). */
function summarizeGains(window: readonly PruningRecordView[]): PruningGainSummary {
  let improvedCount = 0;
  let maxPrimaryDelta: number | null = null;
  for (const rec of window) {
    const eff = rec.effect;
    if (eff == null) continue;
    if (eff.effect === "improved") improvedCount += 1;
    const delta = eff.delta;
    if (delta == null) continue;
    for (const key of SCORE_DELTA_PRIMARY_KEYS) {
      const value = delta[key];
      if (typeof value === "number" && Number.isFinite(value) && (maxPrimaryDelta === null || value > maxPrimaryDelta)) {
        maxPrimaryDelta = value;
      }
    }
  }
  return { improvedCount, maxPrimaryDelta };
}

/**
 * Evaluate one target (design §2.1/§2.2, rulings R1/R2/R3/R7). Returns a
 * suggestion when the window holds ≥ `PRUNE_MIN_SAMPLES` effect records and none
 * shows a positive gain; otherwise null. Suppressed (explore-reserve) targets,
 * zero-effect-record targets, and under-sampled targets are never suggested.
 */
export function evaluatePruning(input: PruningInput): PruningSuggestion | null {
  if (input.suppressed === true) return null; // ruling R3: explore-first, prune-later
  const effectRecords = input.records.filter((r) => r.effect != null);
  if (effectRecords.length === 0) return null; // ruling R7: zero-record ⇒ E2 explore reserve
  const window = effectRecords.slice(-PRUNE_WINDOW);
  if (window.length < PRUNE_MIN_SAMPLES) return null; // ruling R1: insufficient samples ⇒ not eligible
  if (window.some(isPositiveGain)) return null; // ruling R1: any positive gain ⇒ not eligible
  return {
    target: input.target,
    component: TARGET_TO_COMPONENT[input.target],
    window: { sampleCount: window.length, minSamples: PRUNE_MIN_SAMPLES, windowSize: PRUNE_WINDOW },
    evidenceRefs: window.map((r) => r.proposalId),
    gainSummary: summarizeGains(window),
  };
}

/** Evaluate every EvoTarget (single source of truth: `EVO_TARGETS`). */
export function evaluatePruningAll(
  recordsByTarget: ReadonlyMap<EvoTarget, readonly PruningRecordView[]>,
  suppressed: ReadonlySet<EvoTarget> = new Set(),
): PruningSuggestion[] {
  const out: PruningSuggestion[] = [];
  for (const target of EVO_TARGETS) {
    const suggestion = evaluatePruning({
      target,
      records: recordsByTarget.get(target) ?? [],
      suppressed: suppressed.has(target),
    });
    if (suggestion !== null) out.push(suggestion);
  }
  return out;
}
