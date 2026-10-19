import { PatternMiner } from "./pattern_miner.js";
import { PatternMerger } from "./pattern_merger.js";
import { CrossProjectValidator } from "./pattern_cross_validator.js";
import type {
  ExecutionTrajectory,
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

/** P3 — derive a card's promotion status from its `supportingEvidence`. */
export function patternVerification(pattern: MinedPattern): PatternVerification {
  return pattern.supportingEvidence !== undefined && pattern.supportingEvidence.length > 0
    ? "verified"
    : "unverified";
}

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

    // 7. Return patterns that were added in this update cycle.
    return stamped.filter((p) => !beforeIds.has(p.id));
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
