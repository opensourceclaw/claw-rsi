import type { MinedPattern, ProjectResult } from "./types.js";

/**
 * Validates patterns across multiple projects to ensure they generalise
 * beyond a single codebase.  A pattern must be successfully applied in at
 * least `minProjects` distinct projects before it is considered valid.
 */
export class CrossProjectValidator {
  private readonly minProjects: number;
  private stats: Record<string, { total: number; successes: number; failures: number }>;

  constructor(config?: { minProjects?: number }) {
    this.minProjects = config?.minProjects ?? 2;
    this.stats = {};
  }

  /**
   * Validate a single pattern against a list of per-project results.
   * Returns `true` when the pattern succeeded in >= minProjects distinct
   * projects.  Per-project statistics are updated as a side effect.
   */
  validate(pattern: MinedPattern, projectResults: ProjectResult[]): boolean {
    const successes = new Set<string>();

    for (const r of projectResults) {
      if (r.patternId !== pattern.id) continue;

      // Initialise per-project stats on first encounter.
      if (!this.stats[r.project]) {
        this.stats[r.project] = { total: 0, successes: 0, failures: 0 };
      }

      this.stats[r.project].total += 1;

      if (r.success) {
        this.stats[r.project].successes += 1;
        successes.add(r.project);
      } else {
        this.stats[r.project].failures += 1;
      }
    }

    return successes.size >= this.minProjects;
  }

  /**
   * Convenience: filter a list of patterns to only those that pass
   * cross-project validation.
   */
  validateGroup(
    patterns: MinedPattern[],
    projectResults: ProjectResult[],
  ): MinedPattern[] {
    return patterns.filter((p) => this.validate(p, projectResults));
  }

  /**
   * Return a snapshot of the per-project statistics accumulated so far.
   */
  getStats(): Record<string, { total: number; successes: number; failures: number }> {
    return { ...this.stats };
  }
}
