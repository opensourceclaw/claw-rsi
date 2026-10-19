/**
 * claw-rsi S2 — four-layer failure classifier / experience card miner.
 *
 * Maps one ExecutionTrajectory into candidate cards for the Life-Harness layers
 * (contract / skill / action / trajectory). Contract and action are deterministic
 * signatures; skill and trajectory are heuristic, so they get lower confidence
 * and their promotion requires human confirmation (see PatternLibrary.verify).
 *
 * Red lines: no validation evidence is invented — every produced card is
 * `unverified` and carries only its origin-run provenance.
 */

import type {
  ActivationTiming,
  ExecutionTrajectory,
  FailureLayer,
  MinedPattern,
  OriginRunRef,
} from "./types.js";

export const EXPERIENCE_LAYER_ORDER: readonly FailureLayer[] = [
  "contract",
  "skill",
  "action",
  "trajectory",
];

export const EXPERIENCE_LAYER_ACTIVATION: Record<FailureLayer, ActivationTiming> = {
  contract: "pre-interaction",
  skill: "task-conditioning",
  action: "pre-execution",
  trajectory: "post-feedback",
};

const SIGNATURES: Record<FailureLayer, { content: string; patterns: readonly RegExp[] }> = {
  contract: {
    content: "contract violation: tool call outside the allowed schema",
    patterns: [/unknown tool/i, /not permitted/i, /policy violation/i, /unsupported action/i],
  },
  action: {
    content: "action realization failure: tool call missing required parameter",
    patterns: [
      /missing required parameter/i,
      /invalid arguments/i,
      /malformed json/i,
      /expected object/i,
    ],
  },
  skill: {
    content: "procedural skill missing: no applicable procedure for the task",
    patterns: [
      /no known procedure/i,
      /skill not found/i,
      /unknown procedure/i,
      /no applicable skill/i,
    ],
  },
  trajectory: {
    content: "trajectory degradation: repeated steps or exhausted budget",
    patterns: [
      /budget exhausted/i,
      /max steps/i,
      /repeated/i,
      /stagnat/i,
      /no progress/i,
      /timeout/i,
    ],
  },
};

/** First matching layer in earliest-dominant order; null when no signature hits. */
export function classifyFailureLayer(text: string): FailureLayer | null {
  for (const layer of EXPERIENCE_LAYER_ORDER) {
    if (SIGNATURES[layer].patterns.some((pattern) => pattern.test(text))) return layer;
  }
  return null;
}

/**
 * Confidence is informational: contract/action are deterministic signatures
 * (0.9 from errors, 0.6 from stdout only); skill/trajectory are heuristic
 * (0.6 / 0.3) and their promotion needs human confirmation regardless.
 */
function confidenceOf(layer: FailureLayer, fromErrors: boolean): number {
  const strong = layer === "contract" || layer === "action";
  return fromErrors ? (strong ? 0.9 : 0.6) : strong ? 0.6 : 0.3;
}

export interface MineExperienceOptions {
  /** Override signature content per layer (extension/tests). */
  readonly contentOverrides?: Partial<Record<FailureLayer, string>>;
}

/**
 * Extract at most one candidate card per observed layer. Errors take precedence
 * over stdout hints for the same layer (no double counting). A card is produced
 * only when at least one signature matched — nothing is fabricated.
 */
export function mineExperienceCards(
  trajectory: ExecutionTrajectory,
  origin: OriginRunRef,
  opts: MineExperienceOptions = {},
): MinedPattern[] {
  const errorCounts = new Map<FailureLayer, number>();
  const stdoutCounts = new Map<FailureLayer, number>();

  for (const entry of trajectory.errors) {
    const layer = classifyFailureLayer(entry.error);
    if (layer !== null) errorCounts.set(layer, (errorCounts.get(layer) ?? 0) + 1);
  }
  for (const line of trajectory.stdout) {
    const layer = classifyFailureLayer(line);
    if (layer !== null) stdoutCounts.set(layer, (stdoutCounts.get(layer) ?? 0) + 1);
  }

  const cards: MinedPattern[] = [];
  for (const layer of EXPERIENCE_LAYER_ORDER) {
    const errorCount = errorCounts.get(layer) ?? 0;
    const stdoutCount = stdoutCounts.get(layer) ?? 0;
    if (errorCount === 0 && stdoutCount === 0) continue;

    const fromErrors = errorCount > 0;
    cards.push({
      id: `${origin.runId}:${layer}`,
      type: layer,
      content: opts.contentOverrides?.[layer] ?? SIGNATURES[layer].content,
      source: `experience-miner:${layer}`,
      frequency: fromErrors ? errorCount : stdoutCount,
      confidence: confidenceOf(layer, fromErrors),
      firstSeen: trajectory.timestamp,
      lastSeen: trajectory.timestamp,
      applicableSituation: `project=${trajectory.project} session=${trajectory.session} run=${origin.runId}`,
      failureLayer: layer,
      activationTiming: EXPERIENCE_LAYER_ACTIVATION[layer],
      originRuns: [origin],
      verification: "unverified",
    });
  }
  return cards;
}
