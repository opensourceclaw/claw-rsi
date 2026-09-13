/**
 * claw-rsi v5.7.0 (T2) — success-strategy card channel (MUSE layered-experience
 * mechanism: three subtypes). rsi PRODUCES, claw-mem STORES — the card object
 * shape below is the verbatim consumer of the FROZEN mem v7.8.0 contract
 * (design §2.3): `storeErrorPatternCard({..., cardType: "success-strategy",
 * successStrategy: {subtype, applicableWhen, steps}})`. mem v7.8.0 may land
 * after this version — tests lock the contract via a source-lock against the
 * mem design document, not against shipped mem code.
 *
 * Evidence discipline (design §3, ruling #4): a success card requires BOTH an
 * approved run AND an acceptance report containing executable steps — no
 * evidence, no card (anti memory-poisoning, Era §9; provenance mandatory).
 * Dual-side per-cycle cap reuses MAX_CARDS_PER_CYCLE.
 */
import type { ErrorPatternCardDraft } from "../analyzer.js";
import { MAX_CARDS_PER_CYCLE, MIN_CARD_RESOLUTION_LENGTH } from "../analyzer.js";

/** mem v7.8.0 frozen union (contract §2.3 source-of-truth: mem design doc). */
export type StrategySubtype = "procedural" | "strategic" | "tool-usage";

/** rsi-side extraction channel (rides the extraSignals lane like FailureDiagnosis). */
export interface SuccessStrategyDiagnosis {
  subtype: StrategySubtype;
  /** When this strategy should be reused (mirrors errorSignature.trigger slot). */
  applicableWhen: string;
  /** Executable steps (procedural) or decision points (strategic/tool-usage); ≥1. */
  steps: string[];
  /** The approved run this strategy was distilled from (evidence anchor). */
  outcomeRunId: string;
  /** One-sentence summary (becomes the card resolution head). */
  summary: string;
}

/** success-strategy card object — mem v7.8.0 contract shape (verbatim fields). */
export interface SuccessStrategyCardDraft extends ErrorPatternCardDraft {
  cardType: "success-strategy";
  successStrategy: {
    subtype: StrategySubtype;
    applicableWhen: string;
    steps: string[];
  };
  provenance: { source: string; author?: string };
}

export interface SuccessEvidence {
  /** Host acceptance verdict for the run (caller-supplied; rsi never judges). */
  runApproved: boolean;
  /** The acceptance report contains executable steps (caller-verified). */
  reportHasSteps: boolean;
}

/**
 * Convert a diagnosis into a success-strategy card draft. Returns null unless
 * BOTH evidence conditions hold (ruling #4) or fields fail the mem floor
 * (resolution ≥ MIN_CARD_RESOLUTION_LENGTH — padded with the run anchor rather
 * than silently dropped, same discipline as v5.6.0).
 */
export function toSuccessStrategyCard(
  diag: SuccessStrategyDiagnosis,
  evidence: SuccessEvidence,
): SuccessStrategyCardDraft | null {
  if (!evidence.runApproved || !evidence.reportHasSteps) return null;
  if (!diag.applicableWhen.trim() || diag.steps.length === 0) return null;
  let resolution = diag.summary.trim() || diag.steps[0].trim();
  if (resolution.length < MIN_CARD_RESOLUTION_LENGTH) {
    resolution = `${resolution}（来源：验收通过的 run ${diag.outcomeRunId}，含 ${diag.steps.length} 个可执行步骤）`;
  }
  return {
    errorSignature: {
      trigger: diag.applicableWhen.trim(),
      symptom: `run ${diag.outcomeRunId} 验收通过（成功经验复用）`,
    },
    rootCauseCategory: "skill-defect" as never, // REQUIRED by the shared schema; semantics unused on the success side (mem contract keeps the field for one-shape storage)
    resolution,
    cardType: "success-strategy",
    successStrategy: {
      subtype: diag.subtype,
      applicableWhen: diag.applicableWhen.trim(),
      steps: diag.steps.map((s) => s.trim()).filter(Boolean),
    },
    provenance: { source: `rsi:v5.7.0:${diag.outcomeRunId}` },
  };
}

/**
 * Dual-side per-cycle cap (design §3): error-pattern drafts + success drafts
 * together respect MAX_CARDS_PER_CYCLE; error drafts keep priority (existing
 * behavior frozen), success drafts fill the remainder in input order.
 */
export function capCardsPerCycle<TError, TSuccess>(
  errorDrafts: TError[],
  successDrafts: TSuccess[],
): { errorDrafts: TError[]; successDrafts: TSuccess[] } {
  const errorKept = errorDrafts.slice(0, MAX_CARDS_PER_CYCLE);
  const remaining = Math.max(0, MAX_CARDS_PER_CYCLE - errorKept.length);
  return { errorDrafts: errorKept, successDrafts: successDrafts.slice(0, remaining) };
}
