import { PatternMiner } from "./pattern_miner.js";
import { PatternMerger } from "./pattern_merger.js";
import { CrossProjectValidator } from "./pattern_cross_validator.js";
import type {
  ExecutionTrajectory,
  MinedPattern,
  MinedPatternType,
  PatternLibraryConfig,
  ProjectResult,
} from "./types.js";

const DEFAULTS = {
  jaccardThreshold: 0.7,
  minFrequency: 2,
  minConfidence: 0.3,
  minProjects: 2,
  maxPatterns: 100,
} as const;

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

    // 5. Persist validated patterns.
    this._store.clear();
    for (const pattern of validated) {
      this._store.set(pattern.id, pattern);
    }

    // 6. Enforce capacity limit.
    this._trimToMax();

    // 7. Return patterns that were added in this update cycle.
    return validated.filter((p) => !beforeIds.has(p.id));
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
