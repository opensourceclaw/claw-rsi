import { PatternMiner } from "./pattern_miner.js";
import { PatternMerger } from "./pattern_merger.js";
import { CrossProjectValidator } from "./pattern_cross_validator.js";
import { loadStoredPatterns, savePatternsAtomic } from "./pattern_store.js";
import type {
  ExecutionTrajectory,
  FailureLayer,
  MinedPattern,
  MinedPatternType,
  PatternLibraryConfig,
  PatternVerification,
  ProjectResult,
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
    if (this._storagePath !== null) {
      // Cross-process rehydration. Tolerant read; verification is re-derived
      // from evidence only (originRuns never promote).
      for (const card of loadStoredPatterns(this._storagePath)) {
        const stamped = { ...card, verification: patternVerification(card) };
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

    // 4b. P3 — stamp promotion status (derived from supportingEvidence; a card
    // with no evidence is marked `unverified`, never fabricated as verified).
    const stamped = validated.map((p) => ({ ...p, verification: patternVerification(p) }));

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
    const stamped = merged.map((card) => ({
      ...card,
      verification: patternVerification(card),
    }));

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
   */
  promotable(): MinedPattern[] {
    return this.getAll().filter(isPromotable);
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

    const evidenceRefs = Array.from(
      new Set([...(card.verificationEvidence ?? card.supportingEvidence ?? []), evidence]),
    );
    card.verificationEvidence = evidenceRefs;
    card.verification = patternVerification(card);
    card.lastValidatedAt = (opts.now ?? Date.now)();
    this._persist();
    return { status: "verified", card };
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
