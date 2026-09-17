/**
 * claw-rsi v6.0.0-rc.1 — Meta-policy lifecycle types (design §3/§4; APPROVED).
 *
 * INTERNAL SURFACE (review G-3): this module is not exported via the package
 * `exports` map. Opening an export creates a long-term compatibility contract;
 * these symbols' current role is internal governance only.
 */

import type { DecisionChoice, DecisionPointId } from "../replay/types.js";

/** The five decision-point choices, canonical order = DECISION_POINT_ID_LIST. */
export type PolicyChoiceSet = DecisionChoice[];

export type PolicyDerivation = "initial-default" | "replay-selection" | "manual";

export type PolicyStatus = "proposed" | "adopted" | "rejected" | "rolled-back";

export type SampleAdequacy = "adequate" | "insufficient" | "uncalibrated";

/** Persisted strategy version (design §3.2). Content-addressed: id ≡ π:<hash>. */
export interface PolicyVersionRecord {
  id: string;
  choices: PolicyChoiceSet;
  parentId: string | null;
  derivedFrom: PolicyDerivation;
  createdAt: number;
  status: PolicyStatus;
  gate: PolicyGateVerdict | null;
  evidence: { reportHash: string } | null;
  baseline: Record<string, number> | null;
}

/** Policy-scoped audit entry (design §5.4 ruling (ii): stored with the policy store, NOT AuditLineage). */
export interface PolicyAuditEntry {
  policyId: string;
  event: "generated" | "gated" | "adopted" | "rolled-back";
  at: number;
  verdictRef?: string;
}

export interface PolicyGateVerdict {
  policyId: string;
  parentId: string | null;
  pieces: {
    evidence: { ok: boolean; reportHash: string | null; recomputable: boolean; reason?: string };
    lineage: { ok: boolean; chain: string[]; reason?: string };
    rollbackPoint: { ok: boolean; baseline: Record<string, number> | null; reason?: string };
    nonDegradation: {
      comparable: boolean;
      deltaVsCurrent: number | null;
      /** β-free margin (quality-face delta): the pass is β-independent iff betaFreeMargin >= deltaVsCurrent. */
      betaFreeMargin: number | null;
      unverifiableByReplay: DecisionPointId[];
      provisional: boolean;
      sampleAdequacy: SampleAdequacy;
      reason?: string;
    };
  };
  decision: "admissible" | "requires-human-review" | "rejected";
  /** Each entry is prefixed with its decision-table row tag (design §4.3), e.g. "#2 …". */
  reasons: string[];
}

export interface PolicyReportInput {
  versions: readonly PolicyVersionRecord[];
  currentPolicyId: string | null;
  // NOTE (review C-4): NO switch field of any kind exists here — [not-wired]
  // annotations on adopted versions are structurally un-turn-off-able.
}

export interface PolicyReport {
  /** Human-readable full text (English). */
  text: string;
  /** Honesty annotations, mirror of the stable marker tokens in `text`. */
  markers: {
    /** [not-wired] — every adopted version (C-4: mandatory, non-disableable). */
    notWired: number;
    /** [provisional] — gate pass relied on uncalibrated β terms. */
    provisional: number;
    /** [uncalibrated-sample] — sample adequacy could not be judged (thresholds uncalibrated). */
    uncalibratedSample: number;
    /** [insufficient-sample] — evidence face empty / judged insufficient. */
    insufficientSample: number;
    /** [unverifiable-by-replay] — the version touches non-replayable decision points. */
    unverifiableByReplay: number;
  };
}
