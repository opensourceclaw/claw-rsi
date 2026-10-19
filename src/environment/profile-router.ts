/**
 * claw-rsi S4-M3 — minimal profile routers (ruling 4).
 *
 * Deliberately NOT agentic: routing is deterministic and cost-bounded. Derived
 * regime labels are accepted only above a conservative confidence threshold;
 * below it the task is treated as having no regime and falls back to default.
 */

import type { ProfileRouter, ProfileSummary, TaskEnvelope } from "./types.js";

/** Conservative default for derived regime labels. */
export const DEFAULT_REGIME_CONFIDENCE_MIN = 0.8;

function assertNonEmpty(profiles: ReadonlyArray<ProfileSummary>): void {
  if (profiles.length === 0) {
    throw new RangeError("no harness profiles registered — routing cannot proceed");
  }
}

function requireRegistry(profiles: ReadonlyArray<ProfileSummary>, profileRef: string): void {
  if (!profiles.some((profile) => profile.profileRef === profileRef)) {
    throw new RangeError(`routing target is not registered: ${profileRef}`);
  }
}

/** Every task goes to the single default profile. */
export class SingleProfileRouter implements ProfileRouter {
  constructor(private readonly defaultProfileRef: string) {}

  async route(_task: TaskEnvelope, profiles: ReadonlyArray<ProfileSummary>): Promise<string> {
    assertNonEmpty(profiles);
    requireRegistry(profiles, this.defaultProfileRef);
    return this.defaultProfileRef;
  }
}

export interface RegimeTagRouterOptions {
  readonly defaultProfileRef: string;
  /**
   * Minimum confidence for a `derived` regime label to be used for routing.
   * Declared labels bypass this threshold. Default 0.8 (conservative).
   */
  readonly minDerivedConfidence?: number;
}

/**
 * Deterministic regime matching:
 *  1. no regime, or a low-confidence derived regime ⇒ default;
 *  2. profiles advertising the regime id (lexicographic tie-break);
 *  3. no match ⇒ default.
 */
export class RegimeTagRouter implements ProfileRouter {
  private readonly defaultProfileRef: string;
  private readonly minDerivedConfidence: number;

  constructor(opts: RegimeTagRouterOptions) {
    const min = opts.minDerivedConfidence ?? DEFAULT_REGIME_CONFIDENCE_MIN;
    if (!Number.isFinite(min) || min < 0 || min > 1) {
      throw new RangeError(`minDerivedConfidence must be within [0,1]; got ${min}`);
    }
    this.defaultProfileRef = opts.defaultProfileRef;
    this.minDerivedConfidence = min;
  }

  async route(task: TaskEnvelope, profiles: ReadonlyArray<ProfileSummary>): Promise<string> {
    assertNonEmpty(profiles);
    const fallback = (): string => {
      requireRegistry(profiles, this.defaultProfileRef);
      return this.defaultProfileRef;
    };

    const regime = task.regime;
    if (regime === null) return fallback();
    if (regime.source === "derived" && (regime.confidence ?? 0) < this.minDerivedConfidence) {
      return fallback();
    }

    const matches = profiles
      .filter((profile) => profile.regimeTags.includes(regime.id))
      .sort((a, b) => a.profileRef.localeCompare(b.profileRef));
    return matches.length > 0 ? matches[0].profileRef : fallback();
  }
}
