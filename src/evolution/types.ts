/**
 * claw-rsi v2.0 — Evolution types.
 *
 * EvoProposal is a separate type from ImprovementProposal (in src/proposer.ts)
 * to avoid collision with the existing proposal structure.
 */

import type { AdmissionResult } from "../sandbox/admission.js";

// ---------------------------------------------------------------------------
// Core Evo types
// ---------------------------------------------------------------------------

export type EvoTarget = "mem" | "cog" | "rl" | "harness" | "protocol";

/** All EvoTarget values (runtime enumeration; single source of truth). */
export const EVO_TARGETS: readonly EvoTarget[] = ["mem", "cog", "rl", "harness", "protocol"] as const;

export type EvoAction = "tune" | "replace" | "disable" | "add" | "remove";

export type EvoRisk = "low" | "medium" | "high";

/**
 * probe-contrast P2 — nomination axis. `invariant` is a cross-project agent
 * weakness (planning / tooling / context / delegation); `domain` is a fact of
 * the current domain. The two axes are nominated and scored independently so a
 * domain special-case never pollutes the general pattern library.
 */
export type ProposalDimension = "invariant" | "domain";

/**
 * probe-contrast P4 — delivery form. Ordered by standing cost: an always-on
 * prose directive pays on every turn; the others pay only when triggered. The
 * scorer's `formCost` dimension reads this; absent ⇒ neutral cost.
 */
export type ProposalForm =
  | "always-on-prose"
  | "skill"
  | "script"
  | "subagent"
  | "plugin-hook";

export interface EvoProposal {
  id: string;
  title: string;
  targetModule: EvoTarget;
  action: EvoAction;
  currentValue: number;
  expectedValue: number;
  risk: EvoRisk;
  rationale: string;
  createdAt: number;
  /**
   * probe-contrast P2 (additive): the nomination axis. Absent when the generator
   * was not configured with axes (legacy single-track behavior).
   */
  dimension?: ProposalDimension;
  /**
   * probe-contrast P4 (additive): the delivery form. Drives the scorer's formCost
   * dimension. Absent ⇒ neutral cost (legacy scores unchanged).
   */
  form?: ProposalForm;
  /** probe-contrast P4 (additive): when this proposal triggers, e.g. a file glob or event. */
  triggerLine?: string;
  /** probe-contrast P4 (additive): script paths this proposal references. */
  referencedScripts?: string[];
  /** probe-contrast P4 (additive): script paths actually attached to the proposal. */
  attachedScripts?: string[];
  /**
   * v6.12 (SIM §4-2, additive): evolve-set task ids this candidate predicts it
   * will fix. Recorded before evaluation; the prediction ledger is the durable
   * source, this field is the in-memory proposal stamp.
   */
  predictedTaskIds?: string[];
  /**
   * evaluatorImmutability (additive): files/areas this proposal modifies. Feeds
   * the protected-surface gate; absent ⇒ no evaluator surface is claimed (the
   * gate stays silent, legacy proposals are unaffected).
   */
  touchedSurfaces?: string[];
  /**
   * evaluatorImmutability (additive): the sanctioned exception channel. A
   * protected-surface proposal carrying this marker is never auto-adopted — it
   * is routed to the human-ruling bucket instead of validated/rejected.
   */
  requiresHumanRuling?: boolean;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Gate names. v6.2.0 E2 (additive): "leakage" is the pre-evaluation critic gate
 * (design §2.3, ruling R4), ordered first in `gates[]`.
 *
 * v6.3.0 E3 (additive): "domainGuard" is the ModularRSI verification-trio gate
 * (single gate, three segments — design §2.5, ruling R1); "noiseFloor" /
 * "shaping" / "cost" are the three selection-side gates (design §2.1–2.4,
 * ruling R2). Consumers read known gate names and ignore unknown ones (rc.2
 * tolerant-parsing spirit).
 */
export type GateName =
  | "safety"
  | "plausibility"
  | "governance"
  | "leakage"
  | "domainGuard"
  | "formContract"
  | "evaluatorImmutability"
  | "noiseFloor"
  | "shaping"
  | "cost";

/**
 * v6.3.0 E3 — per-segment status of a composite gate (design §2.5): "pass" ran
 * and succeeded; "fail" ran and failed; "skipped-degraded" had no source and was
 * skipped (fail-open, never fabricated).
 */
export type GateSegmentStatus = "pass" | "skipped-degraded" | "fail";

/** v6.3.0 E3 — a sub-check within a composite gate (e.g. domainGuard). */
export interface GateSegment {
  name: string;
  status: GateSegmentStatus;
  detail: string;
}

export interface GateResult {
  gate: GateName;
  passed: boolean;
  reason: string;
  /**
   * v6.3.0 E3 (additive): sub-check statuses for a composite gate (domainGuard).
   * Only set by E3 gates; the v6.1.0 three gates never carry it.
   */
  segments?: GateSegment[];
  /**
   * v6.3.0 E3 (additive): true when the gate ran without a real source (no
   * fabrication — design §5). Only set by E3 gates.
   */
  degraded?: boolean;
  /**
   * v6.3.0 E3 (additive): true when the verdict rests on a DESIGN constant
   * rather than a measured/calibrated value (design §1.7/§2.4 — β-involved
   * passes are provisional, never auto-admitted). Only set by E3 gates.
   */
  provisional?: boolean;
}

export interface ValidationResult {
  proposalId: string;
  passed: boolean;
  gates: GateResult[];
  timestamp: number;
  /**
   * evaluatorImmutability (additive): the proposal touches a protected evaluator
   * surface but carries `requiresHumanRuling` — it must be routed to the human
   * ruling bucket, never auto-adopted. Only set when that exception applies.
   */
  requiresHumanRuling?: true;
}

// ---------------------------------------------------------------------------
// Rollback
// ---------------------------------------------------------------------------

export interface RollbackState {
  proposalId: string;
  preSnapshot: Record<string, number>;
  postSnapshot: Record<string, number>;
  regressed: boolean;
  rolledBackAt: number | null;
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export interface AuditEntry {
  proposalId: string;
  createdAt: number;
  validatedAt: number | null;
  appliedAt: number | null;
  rolledBackAt: number | null;
  validationResult: ValidationResult | null;
  rollbackState: RollbackState | null;
  finalStatus: "pending" | "validated" | "applied" | "rolled_back" | "rejected";
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

/**
 * v6.2.0 E2 (design §2.4, ruling R5 = B2') — a self-contained rejection record:
 * `proposalId` for in-process reads; `component` + `hypothesis` to join with a
 * `CandidateEvidence` row (the E1 six-tuple carries no id field). Gate/reason
 * are the decisive (first-failing) gate's structured code.
 */
export interface CandidateRejection {
  proposalId: string;
  component: ComponentTag;
  hypothesis: string;
  gate: GateName;
  reason: string;
}

/**
 * v6.4.0 E4 (design §2.1/§2.2, rulings R1/R7) — the pruning window a suggestion
 * was judged over. Eligibility requires `sampleCount >= minSamples`.
 */
export interface PruningWindow {
  /** Effect records actually inspected for this target (≤ windowSize). */
  sampleCount: number;
  /** Sample floor m. */
  minSamples: number;
  /** Configured window size (max most-recent effect records considered). */
  windowSize: number;
}

/**
 * v6.4.0 E4 (design §2.2, ruling R2) — gain summary over the pruning window.
 * `maxPrimaryDelta` is null when no delta source exists (never fabricated).
 */
export interface PruningGainSummary {
  /** Records labelled "improved" in the window (always 0 for a suggestion). */
  improvedCount: number;
  /** Max primary-key delta over the window; null when no delta source. */
  maxPrimaryDelta: number | null;
}

/**
 * v6.4.0 E4 (design §2.1/§2.2, rulings R2/R4/R6) — a structure-pruning
 * suggestion. REPORT-ONLY: reported to the proposer, never auto-applied (no
 * deletion execution path exists). `component` is the `EvoTarget` mapped through
 * the E1 taxonomy (ruling R6); `evidenceRefs` are the HistoryStore record ids the
 * judgement rests on.
 */
export interface PruningSuggestion {
  target: EvoTarget;
  component: ComponentTag;
  window: PruningWindow;
  evidenceRefs: string[];
  gainSummary: PruningGainSummary;
}

export interface EvolveReport {
  proposals: EvoProposal[];
  validated: EvoProposal[];
  rejected: EvoProposal[];
  rollbacks: RollbackState[];
  auditLog: AuditEntry[];
  /**
   * v6.2.0 E2 (additive, gated by `leakageCritic`): structured rejection reasons
   * for every rejected candidate. Key omitted when the flag is off (byte-identical
   * to v6.1.0) or when there are no rejections.
   */
  rejections?: CandidateRejection[];
  /**
   * v6.4.0 E4 (additive, gated by `structuralPruning`): structure-pruning
   * suggestions (design §2.1/§2.2). Report plane only — never in `gates[]`/the
   * candidate pipeline, and no auto-delete path. Key omitted when the flag is off
   * (byte-identical to v6.3.0) or when there are no suggestions.
   */
  pruningSuggestions?: PruningSuggestion[];
  /**
   * evaluatorImmutability (additive): protected-surface proposals that carry
   * `requiresHumanRuling`. They are excluded from `validated`/`rejected` and
   * stop here for a human ruling. Key omitted when empty.
   */
  humanRuling?: EvoProposal[];
}

// ---------------------------------------------------------------------------
// v3.0 — Pattern Evolution types
// ---------------------------------------------------------------------------

/** S2 — Life-Harness failure layers (earliest dominant bottleneck). */
export type FailureLayer = "contract" | "skill" | "action" | "trajectory";

/** S2 — when a layer's remediation applies (paper §1.3). */
export type ActivationTiming =
  | "pre-interaction"
  | "task-conditioning"
  | "pre-execution"
  | "post-feedback";

/** S2 — backlog-E provenance: the run a card was derived from. */
export interface OriginRunRef {
  runId: string;
  /** Ledger locator, e.g. `.devclaw/rsi-measure-runs.json#<runId>`. */
  ledgerRef: string;
  capturedAt: number;
}

export type MinedPatternType =
  | "api_usage"
  | "architecture"
  | "code_style"
  | "error_recovery"
  | "config_pattern"
  // S2 — experience card four-layer extension (Life-Harness §1.2).
  | FailureLayer;

/**
 * probe-contrast P3 — a library card's promotion status. `unverified` means the
 * card carries no `supportingEvidence`; it may be shown but must not be promoted
 * to a proposal basis (design: plan-draft probe-contrast §P3).
 */
export type PatternVerification = "verified" | "unverified";

/** v0.11 verification loop — policy parameters (policyVersion = 1). */
export interface VerificationPolicy {
  policyVersion: number;
  minDistinctRuns: number;
  minSuccesses: number;
  minSuccessRate: number;
  minSources: number;
  demotionWindow: number;
  demotionConsecutiveFailures: number;
  decayAfterMs: number;
  heuristicHumanConfirmation: boolean;
  repromotionMinNewSuccesses: number;
}

/** v0.11 — materialized projection of the verification-event ledger. */
export interface VerificationRecord {
  status: PatternVerification;
  countedRuns: number;
  successCount: number;
  failureCount: number;
  successRate: number | null;
  distinctPipelines: number;
  distinctActors: number;
  failureStreak: number;
  window: {
    samples: number;
    successCount: number;
    failureCount: number;
    successRate: number | null;
  };
  lastEventAt: number | null;
  lastPositiveAt: number | null;
  promotedAt: number | null;
  demotedAt: number | null;
  decayedAt: number | null;
  humanConfirmedAt: number | null;
  lastNegativeLifecycleAt: number | null;
  newSuccessesSinceLifecycle: number;
  newRunsSinceLifecycle: number;
  lastLifecycleKind: VerificationLifecycleKind | null;
  policyVersion: number;
}

export type VerificationLifecycleKind =
  | "promotion"
  | "demotion"
  | "decay"
  | "human-confirmation";

export interface MinedPattern {
  id: string;
  type: MinedPatternType;
  content: string;
  source: string;
  frequency: number;
  confidence: number;
  firstSeen: number;
  lastSeen: number;
  /**
   * probe-contrast P3 (additive) — when this pattern applies. Consumer-supplied;
   * never fabricated by the miner (absent ⇒ unset).
   */
  applicableSituation?: string;
  /**
   * probe-contrast P3 (additive) — refs to the contrast/evidence records that
   * back this card (e.g. a P1 contrast id). Absent/empty ⇒ `unverified`.
   */
  supportingEvidence?: string[];
  /**
   * probe-contrast P3 (additive) — promotion status, stamped by PatternLibrary
   * (derived from `supportingEvidence`). Absent on hand-built cards; use
   * `patternVerification()` to derive it.
   */
  verification?: PatternVerification;
  /**
   * S2 (additive) — Life-Harness failure layer carried by an experience card.
   * Absent on legacy mined cards.
   */
  failureLayer?: FailureLayer;
  /** S2 (additive) — when this layer's remediation applies. */
  activationTiming?: ActivationTiming;
  /**
   * S2 (additive) — provenance chain (backlog-E). PROVENANCE ONLY: origin runs
   * never promote a card. Absent on legacy cards.
   */
  originRuns?: OriginRunRef[];
  /**
   * devclaw substage classifier (additive) — responsible actor(s) parsed from
   * error context (e.g. "TestAgent (Edith)"). Absent when no actor source.
   */
  actors?: string[];
  /**
   * S2 (additive) — validation evidence refs. This (or the legacy
   * `supportingEvidence`) is the ONLY promotion input. Kept separate from
   * `originRuns` so provenance cannot trigger auto-promotion.
   */
  verificationEvidence?: string[];
  /** S2 (additive) — last successful verification time. */
  lastValidatedAt?: number;
  /**
   * v0.11 (additive) — stable scenario key. Experience cards use
   * `<failureLayer>:<signatureId>`; absent ⇒ no automatic verification.
   */
  scenarioKey?: string;
  /**
   * v0.11 (additive) — materialized projection of the event ledger. When
   * present it is authoritative for `verification`; when absent, legacy
   * evidence-only semantics apply.
   */
  verificationRecord?: VerificationRecord;
  /**
   * v6.12 (SIM §4-2, additive): pre-registered prediction + backfill carried by
   * an experience card. Absent on legacy cards; promotion gates on
   * `backfilled === true` when present.
   */
  prediction?: CandidatePrediction;
}

export interface ExecutionTrajectory {
  id: string;
  project: string;
  session: string;
  stdout: string[];
  files: Record<string, string>;
  errors: Array<{ error: string; context: string }>;
  config: Record<string, unknown>;
  timestamp: number;
}

export interface ProjectResult {
  project: string;
  patternId: string;
  success: boolean;
  appliedAt: number;
  metrics?: Record<string, number>;
}

export interface PatternLibraryConfig {
  jaccardThreshold?: number;
  minFrequency?: number;
  minConfidence?: number;
  minProjects?: number;
  maxPatterns?: number;
  /**
   * S2 (additive) — JSON store path for cross-process persistence. Absent ⇒
   * in-memory only (legacy behavior; no file is written).
   */
  storagePath?: string;
  /**
   * v0.11 (additive) — verification-event ledger path. Absent ⇒ derived next
   * to `storagePath`; when both are absent the ledger is in-memory only.
   */
  verificationLedgerPath?: string;
  /** v0.11 (additive) — policy overrides; defaults are policyVersion 1. */
  verificationPolicy?: Partial<VerificationPolicy>;
}

// ---------------------------------------------------------------------------
// v7 E1 — RRSI component taxonomy + evolution-candidate evidence six-tuple
// (design: docs/design/v7-e1-evidence-six-tuple-design.md §2.1/§2.2)
// ---------------------------------------------------------------------------

/** RRSI component taxonomy tags (closed whitelist). */
export type ComponentTag =
  | "client_tool"
  | "skill"
  | "memory"
  | "subagent"
  | "prompt"
  | "control-flow"
  | "config"
  | "output-plumbing"
  | "context-management";

/** Taxonomy whitelist — single source of truth. */
export const COMPONENT_TAGS: readonly ComponentTag[] = [
  "client_tool",
  "skill",
  "memory",
  "subagent",
  "prompt",
  "control-flow",
  "config",
  "output-plumbing",
  "context-management",
] as const;

/** Consumer-side whitelist guard. */
export function isComponentTag(x: unknown): x is ComponentTag {
  return typeof x === "string" && (COMPONENT_TAGS as readonly string[]).includes(x);
}

/**
 * EvoTarget -> ComponentTag total mapping (design §10-1; conservative default,
 * pending data backfill). rl/harness/protocol are semantic calls flagged for
 * review when E2+ data lands; extend the taxonomy, never re-map existing values.
 */
export const TARGET_TO_COMPONENT: Record<EvoTarget, ComponentTag> = {
  mem: "memory",
  cog: "context-management",
  rl: "control-flow",
  harness: "config",
  protocol: "config",
};

/**
 * Candidate cost delta — same shape as the acceptanceCost slot
 * (null = no real source, never 0).
 */
export interface CandidateCostDelta {
  tokens?: number | null;
  wallClockMs?: number | null;
}

/**
 * v6.12 (SIM, arXiv 2611.18856 §4-2): pre-registered prediction and post-hoc
 * backfill for one candidate. Predicted ids are recorded BEFORE evaluation;
 * fixed/missed are filled after. `backfilled` distinguishes an honest backfill
 * from a missing one — promotion requires `backfilled === true`.
 */
export interface CandidatePrediction {
  /** Evolve-set task ids the candidate claims it will fix (recorded pre-evaluation). */
  predictedTaskIds: string[];
  /** Post-hoc: tasks actually fixed. */
  fixedIds?: string[];
  /** Post-hoc: predicted tasks that were missed (never silently dropped). */
  missedIds?: string[];
  /** True only after a complete backfill (fixed ∪ missed = predicted). */
  backfilled: boolean;
  /** Epoch ms of pre-registration. */
  predictedAt: number;
  /** Epoch ms of backfill. */
  backfilledAt?: number;
}

/**
 * Evolution-candidate-level evidence six-tuple (design §2.1).
 *
 * No-fabrication field semantics (design §4):
 *  - component / hypothesis / accepted: always present (construction-guaranteed);
 *  - diffRef: omitted when the candidate has no lineage record;
 *  - scoreDelta: omitted when no measured effect, or the primary key is absent
 *    (never fabricated);
 *  - costDelta: omitted today — no per-candidate cost source exists.
 */
export interface CandidateEvidence {
  component: ComponentTag;
  hypothesis: string;
  diffRef?: string;
  scoreDelta?: number | null;
  costDelta?: CandidateCostDelta | null;
  accepted: boolean;
  /**
   * Plan A (additive, same `candidateEvidence` gate): admission judgment from the
   * latest measured sandbox contrast for this proposal. Omitted when no measured
   * contrast carries an admission face (never fabricated).
   */
  admission?: AdmissionResult;
  /**
   * v6.12 (additive): pre-registered prediction + backfill from the prediction
   * ledger. Omitted when the candidate has no prediction record (no fabrication).
   */
  prediction?: CandidatePrediction;
}
