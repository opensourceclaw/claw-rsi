import * as path from "node:path";

import { PatternMiner } from "./pattern_miner.js";
import { PatternMerger } from "./pattern_merger.js";
import { CrossProjectValidator } from "./pattern_cross_validator.js";
import { loadStoredPatterns, savePatternsAtomic } from "./pattern_store.js";
import {
  evaluatePredictionPromotionGate,
  type PredictionGateActivation,
} from "./prediction_ledger.js";
import {
  DEFAULT_VERIFICATION_POLICY,
  VerificationLedger,
  evaluateVerificationRecord,
} from "./verification_ledger.js";
import type {
  VerificationAction,
  VerificationAdviceSource,
  VerificationDecision,
  VerificationEvent,
  VerificationOutcome,
} from "./verification_ledger.js";
import type {
  ExecutionTrajectory,
  FailureLayer,
  MinedPattern,
  MinedPatternType,
  PatternLibraryConfig,
  PatternVerification,
  ProjectResult,
  VerificationPolicy,
  VerificationRecord,
} from "./types.js";

const DEFAULTS = {
  jaccardThreshold: 0.7,
  minFrequency: 2,
  minConfidence: 0.3,
  minProjects: 2,
  maxPatterns: 100,
} as const;

// ---------------------------------------------------------------------------
// probe-contrast P3 — evidence-backed cards + reuse-time re-verification
// ---------------------------------------------------------------------------

/**
 * probe-contrast P3 — mandatory reuse-time notice. A library fact is a
 * hypothesis, not a fact: any consumer that surfaces a card to drive work must
 * carry this notice (design: plan-draft probe-contrast §P3).
 */
export const PATTERN_REVERIFY_NOTICE =
  "Library fact is a hypothesis — re-verify against current evidence before use.";

/**
 * P3/S2 — derive a card's promotion status from VALIDATION EVIDENCE only.
 * `verificationEvidence` (S2) takes precedence; `supportingEvidence` remains the
 * legacy P3 input. `originRuns` is provenance and NEVER promotes a card.
 */
export function patternVerification(pattern: MinedPattern): PatternVerification {
  // v0.11: the ledger projection is authoritative when present.
  if (pattern.verificationRecord !== undefined) return pattern.verificationRecord.status;
  const evidence = pattern.verificationEvidence ?? pattern.supportingEvidence;
  return evidence !== undefined && evidence.length > 0 ? "verified" : "unverified";
}

/** S2 — outcome of an explicit verification call. */
export type PatternVerifyStatus =
  | "verified"
  | "requires-human-confirmation"
  | "not-found";

export interface PatternVerifyResult {
  status: PatternVerifyStatus;
  card?: MinedPattern;
  /** Set when `status === "requires-human-confirmation"`. */
  layer?: FailureLayer;
}

/** v0.11 — one re-verification observation for a scenario. */
export interface RecordVerificationInput {
  scenarioKey: string;
  runId: string;
  pipelineId?: string | null;
  project?: string | null;
  actor?: string | null;
  outcome: VerificationOutcome;
  adviceApplied: boolean;
  adviceSource?: VerificationAdviceSource;
  evidenceRef?: string | null;
  observedAt?: number;
  /** Capture/decision time; defaults to observedAt or now. */
  now?: number;
  reason?: string;
}

export interface RecordVerificationResult {
  status: "recorded" | "not-found";
  action: VerificationAction;
  duplicate: boolean;
  event: VerificationEvent | null;
  record: VerificationRecord | null;
  card: MinedPattern | null;
}

/** S2 — skill/trajectory attribution is heuristic; promotion needs a human. */
export const HUMAN_CONFIRMATION_LAYERS: readonly FailureLayer[] = ["skill", "trajectory"];

/**
 * P3 — promotion gate: only evidence-backed cards may become a proposal basis.
 * A card with no `supportingEvidence` is `unverified` and never promoted.
 */
export function isPromotable(pattern: MinedPattern): boolean {
  return patternVerification(pattern) === "verified";
}

/**
 * Central library that mines, merges, validates, and stores cross-project
 * execution patterns.  Acts as the main entry point for the v3.0 pattern
 * evolution pipeline.
 */
export class PatternLibrary {
  readonly miner: PatternMiner;
  readonly merger: PatternMerger;
  readonly validator: CrossProjectValidator;

  private readonly _store: Map<string, MinedPattern>;
  private _projectResults: ProjectResult[];
  private readonly _maxPatterns: number;
  private readonly _storagePath: string | null;
  private readonly _ledger: VerificationLedger;
  private readonly _policy: VerificationPolicy;

  constructor(config?: PatternLibraryConfig) {
    this.miner = new PatternMiner({
      minFrequency: config?.minFrequency ?? DEFAULTS.minFrequency,
      minConfidence: config?.minConfidence ?? DEFAULTS.minConfidence,
    });
    this.merger = new PatternMerger({
      jaccardThreshold: config?.jaccardThreshold ?? DEFAULTS.jaccardThreshold,
      minConfidence: config?.minConfidence ?? DEFAULTS.minConfidence,
    });
    this.validator = new CrossProjectValidator({
      minProjects: config?.minProjects ?? DEFAULTS.minProjects,
    });
    this._store = new Map();
    this._projectResults = [];
    this._maxPatterns = config?.maxPatterns ?? DEFAULTS.maxPatterns;
    this._storagePath = config?.storagePath ?? null;
    this._policy = { ...DEFAULT_VERIFICATION_POLICY, ...(config?.verificationPolicy ?? {}) };
    const ledgerPath =
      config?.verificationLedgerPath ??
      (this._storagePath !== null
        ? path.join(path.dirname(this._storagePath), "rsi-verification-events.jsonl")
        : null);
    this._ledger = new VerificationLedger(ledgerPath);
    if (this._storagePath !== null) {
      // Cross-process rehydration. The ledger projection is authoritative;
      // legacy evidence-only cards keep their legacy status until they gain a
      // record (no silent demotion on migration).
      for (const card of loadStoredPatterns(this._storagePath)) {
        const stamped = this._stampCard({ ...card, verification: patternVerification(card) });
        this._store.set(stamped.id, stamped);
      }
      this._trimToMax();
    }
  }

  /**
   * Ingest a batch of execution trajectories:
   *  1. Mine new patterns.
   *  2. Merge with existing patterns in the store.
   *  3. Derive project-level results from the trajectories.
   *  4. Cross-project validate all merged patterns.
   *  5. Persist validated patterns in the store (trimmed to maxPatterns).
   *  6. Return the newly-added patterns.
   */
  update(trajectories: ExecutionTrajectory[]): MinedPattern[] {
    const beforeIds = new Set(this._store.keys());

    // 1. Mine new patterns from the fresh batch of trajectories.
    const fresh = this.miner.mine(trajectories);

    // 2. Merge with patterns already in the library.
    const existing = Array.from(this._store.values());
    const merged = this.merger.merge(existing, fresh);

    // 3. Build ProjectResult entries from the trajectories.
    const distinctProjects = [...new Set(trajectories.map((t) => t.project))];

    const batchResults: ProjectResult[] = [];
    for (const pattern of merged) {
      for (const project of distinctProjects) {
        const projectTrajs = trajectories.filter((t) => t.project === project);
        // A pattern is considered "successful" in a project when at least
        // one trajectory from that project completed without errors.
        const success = projectTrajs.some((t) => t.errors.length === 0);
        batchResults.push({
          project,
          patternId: pattern.id,
          success,
          appliedAt: Date.now(),
        });
      }
    }
    this._projectResults.push(...batchResults);

    // 4. Cross-project validation against ALL accumulated results.
    const validated = this.validator.validateGroup(merged, this._projectResults);

    // 4b. P3/v0.11 — stamp promotion status. Ledger projection wins when a
    // scenarioKey exists; legacy evidence remains the fallback.
    const stamped = validated.map((p) =>
      this._stampCard({ ...p, verification: patternVerification(p) }),
    );

    // 5. Persist validated patterns.
    this._store.clear();
    for (const pattern of stamped) {
      this._store.set(pattern.id, pattern);
    }

    // 6. Enforce capacity limit.
    this._trimToMax();

    // 6b. S2 — persist across processes when a store path is configured.
    this._persist();

    // 7. Return patterns that were added in this update cycle.
    return stamped.filter((p) => !beforeIds.has(p.id));
  }

  /**
   * S2 — ingest experience cards directly (the four-layer miner is not the
   * legacy frequency miner). Merge provenance/evidence, stamp verification from
   * validation evidence only, trim, and persist.
   */
  ingestCards(cards: readonly MinedPattern[]): MinedPattern[] {
    const beforeIds = new Set(this._store.keys());
    const merged = this.merger.merge(Array.from(this._store.values()), [...cards]);
    const stamped = merged.map((card) =>
      this._stampCard({ ...card, verification: patternVerification(card) }),
    );

    this._store.clear();
    for (const card of stamped) this._store.set(card.id, card);
    this._trimToMax();
    this._persist();

    return stamped.filter((card) => !beforeIds.has(card.id));
  }

  /**
   * P3 — promotion surface: cards eligible to become a proposal basis. Only
   * evidence-backed (`verified`) cards qualify; `unverified` cards stay
   * queryable but are never promoted.
   *
   * v6.12 (SIM §4-2): a card carrying a pre-registered prediction promotes
   * only when the prediction is backfilled. Observe (default) warns +
   * escape-logs but allows; enforce blocks. Cards without a prediction field
   * are legacy and keep the pre-v6.12 surface in this release.
   */
  promotable(opts: { predictionActivation?: PredictionGateActivation; gateHome?: string } = {}): MinedPattern[] {
    return this.getAll().filter((pattern) => {
      if (!isPromotable(pattern)) return false;
      if (pattern.prediction === undefined) return true;
      return evaluatePredictionPromotionGate({
        subjectId: pattern.id,
        prediction: pattern.prediction,
        activation: opts.predictionActivation,
        gateHome: opts.gateHome,
      }).allowed;
    });
  }

  /**
   * P3 — resolve a card for reuse. Any consumer referencing a stored card must
   * carry the returned `notice` (a library fact is a hypothesis, not a fact).
   * Returns null when the id is unknown.
   */
  reference(id: string): { pattern: MinedPattern; notice: string } | null {
    const pattern = this._store.get(id);
    if (pattern === undefined) return null;
    return { pattern, notice: PATTERN_REVERIFY_NOTICE };
  }

  /**
   * S2 — explicit verification. Only validation evidence promotes; provenance
   * (`originRuns`) never does. Skill/trajectory attribution is heuristic, so
   * those layers require a human confirmation flag (semi-automatic verdict).
   * Persists the card store atomically when configured.
   */
  verify(
    cardId: string,
    evidence: string,
    opts: { humanConfirmed?: boolean; now?: () => number } = {},
  ): PatternVerifyResult {
    if (evidence.trim().length === 0) {
      throw new RangeError("verification evidence must be a non-empty reference");
    }
    const card = this._store.get(cardId);
    if (card === undefined) return { status: "not-found" };

    const layer = card.failureLayer;
    if (layer !== undefined && HUMAN_CONFIRMATION_LAYERS.includes(layer) && opts.humanConfirmed !== true) {
      return { status: "requires-human-confirmation", card, layer };
    }

    const now = (opts.now ?? Date.now)();
    const evidenceRefs = Array.from(
      new Set([...(card.verificationEvidence ?? card.supportingEvidence ?? []), evidence]),
    );
    card.verificationEvidence = evidenceRefs;

    if (card.scenarioKey !== undefined) {
      // v0.11 manual lane: recorded as a lifecycle event, not a counted
      // reverification. It is excluded from the auto/manual split accordingly.
      this._ledger.append({
        kind: "human-confirmation",
        scenarioKey: card.scenarioKey,
        cardId: card.id,
        cardLayer: card.failureLayer ?? null,
        runId: null,
        outcome: "success",
        adviceApplied: true,
        adviceSource: "human-attestation",
        evidenceRef: evidence,
        observedAt: now,
        now,
        policyVersion: this._policy.policyVersion,
        reason: "manual verification",
      });
      const record = this._ledger.project(card.scenarioKey, { policy: this._policy, now });
      card.verificationRecord = record;
      card.verification = record.status;
      card.lastValidatedAt = record.lastPositiveAt ?? record.humanConfirmedAt ?? now;
    } else {
      card.verification = patternVerification(card);
      card.lastValidatedAt = now;
    }
    this._persist();
    return { status: "verified", card };
  }

  /**
   * v0.11 — record one re-verification observation. Appends to the ledger,
   * re-projects, and applies a promotion/demotion lifecycle event when the
   * pure gate fires. Idempotent: the same event id is appended once.
   */
  recordVerification(input: RecordVerificationInput): RecordVerificationResult {
    const card = this.getAll().find((candidate) => candidate.scenarioKey === input.scenarioKey);
    if (card === undefined) {
      return { status: "not-found", action: "none", duplicate: false, event: null, record: null, card: null };
    }
    const now = input.now ?? input.observedAt ?? Date.now();
    const appended = this._ledger.append({
      kind: "reverified",
      scenarioKey: input.scenarioKey,
      cardId: card.id,
      cardLayer: card.failureLayer ?? null,
      runId: input.runId,
      pipelineId: input.pipelineId ?? null,
      project: input.project ?? null,
      actor: input.actor ?? null,
      outcome: input.outcome,
      adviceApplied: input.adviceApplied,
      adviceSource: input.adviceSource ?? null,
      evidenceRef: input.evidenceRef ?? null,
      observedAt: input.observedAt ?? now,
      now,
      policyVersion: this._policy.policyVersion,
      reason: input.reason ?? "reverified",
    });

    let record = this._ledger.project(input.scenarioKey, { policy: this._policy, now });
    const decision = evaluateVerificationRecord(record, this._policy, {
      layer: card.failureLayer ?? null,
      now,
    });
    let action: VerificationAction = "none";
    let event: VerificationEvent = appended.event;

    if (decision.action !== "none") {
      const kind =
        decision.action === "promote"
          ? "promotion"
          : decision.action === "demote"
            ? "demotion"
            : "decay";
      const lifecycle = this._ledger.append({
        kind,
        scenarioKey: input.scenarioKey,
        cardId: card.id,
        cardLayer: card.failureLayer ?? null,
        runId: null,
        pipelineId: input.pipelineId ?? null,
        project: input.project ?? null,
        actor: input.actor ?? null,
        outcome: decision.action === "promote" ? "success" : decision.action === "demote" ? "failure" : "unknown",
        adviceApplied: true,
        adviceSource: null,
        evidenceRef: input.evidenceRef ?? null,
        observedAt: now,
        now,
        policyVersion: this._policy.policyVersion,
        reason: decision.reasons.join("; "),
        gateSnapshot: {
          distinctRuns: record.countedRuns,
          successCount: record.successCount,
          failureCount: record.failureCount,
          successRate: record.successRate,
          distinctPipelines: record.distinctPipelines,
          distinctActors: record.distinctActors,
          failureStreak: record.failureStreak,
          reason: decision.reasons.join("; "),
        },
      });
      event = lifecycle.event;
      action = decision.action;
      record = this._ledger.project(input.scenarioKey, { policy: this._policy, now });
    }

    card.verificationRecord = record;
    card.verification = record.status;
    if (record.status === "verified") {
      card.lastValidatedAt = record.lastPositiveAt ?? record.humanConfirmedAt ?? now;
    }
    const refs = new Set(card.verificationEvidence ?? []);
    refs.add(appended.event.evidenceRef ?? appended.event.eventId);
    card.verificationEvidence = [...refs];
    this._persist();

    return {
      status: "recorded",
      action,
      duplicate: appended.duplicate,
      event,
      record,
      card,
    };
  }

  /** v0.11 — pure eligibility evaluation for one scenario. */
  evaluateVerification(
    scenarioKey: string,
    opts: { now?: number } = {},
  ): VerificationDecision | null {
    const card = this.getAll().find((candidate) => candidate.scenarioKey === scenarioKey);
    if (card === undefined) return null;
    const now = opts.now ?? Date.now();
    const record = this._ledger.project(scenarioKey, { policy: this._policy, now });
    return evaluateVerificationRecord(record, this._policy, {
      layer: card.failureLayer ?? null,
      now,
    });
  }

  /** v0.11 — idempotent decay sweep for verified cards. */
  sweepVerificationDecay(now: number = Date.now()): { checked: number; decayed: string[] } {
    const decayed: string[] = [];
    for (const card of this.getAll()) {
      if (card.scenarioKey === undefined) continue;
      const record = this._ledger.project(card.scenarioKey, { policy: this._policy, now });
      if (record.status !== "verified") {
        card.verificationRecord = record;
        card.verification = record.status;
        continue;
      }
      const decision = evaluateVerificationRecord(record, this._policy, {
        layer: card.failureLayer ?? null,
        now,
      });
      if (decision.action === "decay") {
        this._ledger.append({
          kind: "decay",
          scenarioKey: card.scenarioKey,
          cardId: card.id,
          cardLayer: card.failureLayer ?? null,
          runId: null,
          outcome: "unknown",
          adviceApplied: true,
          adviceSource: null,
          observedAt: now,
          now,
          policyVersion: this._policy.policyVersion,
          reason: decision.reasons.join("; "),
          gateSnapshot: {
            distinctRuns: record.countedRuns,
            successCount: record.successCount,
            failureCount: record.failureCount,
            successRate: record.successRate,
            distinctPipelines: record.distinctPipelines,
            distinctActors: record.distinctActors,
            failureStreak: record.failureStreak,
            reason: decision.reasons.join("; "),
          },
        });
        const projected = this._ledger.project(card.scenarioKey, { policy: this._policy, now });
        card.verificationRecord = projected;
        card.verification = projected.status;
        decayed.push(card.id);
      } else {
        card.verificationRecord = record;
        card.verification = record.status;
      }
    }
    if (decayed.length > 0) this._persist();
    return { checked: this._store.size, decayed };
  }

  /** v0.11 — L3-2 readout with the mandatory auto/manual split (Q3). */
  verificationStats(): {
    total: number;
    verified: number;
    unverified: number;
    verifiedAuto: number;
    verifiedManual: number;
    rate: number;
    byLayer: Record<string, number>;
    policyVersion: number;
  } {
    const byLayer: Record<string, number> = {};
    let verified = 0;
    let verifiedAuto = 0;
    let verifiedManual = 0;
    for (const card of this._store.values()) {
      const layer = card.failureLayer ?? card.type;
      byLayer[layer] = (byLayer[layer] ?? 0) + 1;
      if (patternVerification(card) !== "verified") continue;
      verified += 1;
      if (card.verificationRecord?.lastLifecycleKind === "promotion") verifiedAuto += 1;
      else verifiedManual += 1;
    }
    const total = this._store.size;
    return {
      total,
      verified,
      unverified: total - verified,
      verifiedAuto,
      verifiedManual,
      rate: total === 0 ? 0 : Math.round((verified / total) * 1e6) / 1e6,
      byLayer,
      policyVersion: this._policy.policyVersion,
    };
  }

  /** S2 — persist the current store (no-op without a configured path). */
  private _persist(): void {
    if (this._storagePath === null) return;
    savePatternsAtomic(this._storagePath, this.getAll());
  }

  /**
   * Query patterns by optional type and minimum confidence threshold.
   * Results are sorted by confidence (descending).
   */
  query(type?: MinedPatternType, minConfidence?: number): MinedPattern[] {
    const result: MinedPattern[] = [];

    for (const pattern of this._store.values()) {
      if (type !== undefined && pattern.type !== type) continue;
      if (minConfidence !== undefined && pattern.confidence < minConfidence) continue;
      result.push(pattern);
    }

    return result.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Return all stored patterns sorted by confidence (descending).
   */
  getAll(): MinedPattern[] {
    return Array.from(this._store.values()).sort(
      (a, b) => b.confidence - a.confidence,
    );
  }

  /**
   * Aggregate library statistics.
   */
  stats(): { total: number; byType: Record<string, number>; avgConfidence: number } {
    const byType: Record<string, number> = {};
    let confidenceSum = 0;

    for (const pattern of this._store.values()) {
      byType[pattern.type] = (byType[pattern.type] ?? 0) + 1;
      confidenceSum += pattern.confidence;
    }

    const total = this._store.size;
    return {
      total,
      byType,
      avgConfidence: total > 0 ? confidenceSum / total : 0,
    };
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * v0.11 — stamp a card from the ledger projection. Cards with a scenarioKey
   * get a record; legacy evidence-verified cards without a record keep their
   * status (no silent demotion on migration). A record, once present, is
   * authoritative.
   */
  private _stampCard(card: MinedPattern, now = Date.now()): MinedPattern {
    if (card.scenarioKey === undefined) return card;
    if (card.verificationRecord === undefined && patternVerification(card) === "verified") {
      return card;
    }
    const record = this._ledger.project(card.scenarioKey, { policy: this._policy, now });
    card.verificationRecord = record;
    card.verification = record.status;
    if (record.status === "verified") {
      card.lastValidatedAt = record.lastPositiveAt ?? record.humanConfirmedAt ?? card.lastValidatedAt;
    }
    return card;
  }

  /**
   * If the library holds more patterns than `_maxPatterns`, discard the
   * lowest-confidence entries until the limit is satisfied.
   */
  private _trimToMax(): void {
    if (this._maxPatterns <= 0 || this._store.size <= this._maxPatterns) return;

    const sorted = Array.from(this._store.entries()).sort(
      ([, a], [, b]) => b.confidence - a.confidence,
    );

    this._store.clear();
    for (let i = 0; i < this._maxPatterns && i < sorted.length; i++) {
      this._store.set(sorted[i][0], sorted[i][1]);
    }
  }
}
