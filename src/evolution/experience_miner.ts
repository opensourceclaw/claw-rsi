/**
 * claw-rsi S2 — four-layer failure classifier / experience card miner.
 *
 * Maps one ExecutionTrajectory into candidate cards for the Life-Harness layers
 * (contract / skill / action / trajectory). Contract and action are deterministic
 * signatures; skill and trajectory are heuristic, so they get lower confidence
 * and their promotion requires human confirmation (see PatternLibrary.verify).
 *
 * devclaw substage failures (`substage <name> failed`, e.g. from execution-log
 * errors) classify as `trajectory`: they are failures of the run's own process
 * sequence, not model-layer contract/action defects. A fifth layer was rejected
 * to keep the Life-Harness four-layer taxonomy closed; the signature id
 * (`devclaw-substage-failed`) preserves the distinction for consumers.
 *
 * Red lines: no validation evidence is invented — every produced card is
 * `unverified` and carries only its origin-run provenance. Actors are parsed
 * verbatim from error context; absent actors stay absent.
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

export interface FailureSignature {
  /** Stable id surfaced on the card source (e.g. experience-miner:trajectory:devclaw-substage-failed). */
  readonly id: string;
  readonly layer: FailureLayer;
  readonly content: string;
  readonly patterns: readonly RegExp[];
}

/** Ordered by layer, then specificity. First match wins. */
export const EXPERIENCE_SIGNATURES: readonly FailureSignature[] = [
  {
    id: "contract-schema",
    layer: "contract",
    content: "contract violation: tool call outside the allowed schema",
    patterns: [/unknown tool/i, /not permitted/i, /policy violation/i, /unsupported action/i],
  },
  {
    id: "skill-missing",
    layer: "skill",
    content: "procedural skill missing: no applicable procedure for the task",
    patterns: [
      /no known procedure/i,
      /skill not found/i,
      /unknown procedure/i,
      /no applicable skill/i,
    ],
  },
  {
    id: "action-parameter",
    layer: "action",
    content: "action realization failure: tool call missing required parameter",
    patterns: [
      /missing required parameter/i,
      /invalid arguments/i,
      /malformed json/i,
      /expected object/i,
    ],
  },
  {
    id: "trajectory-degradation",
    layer: "trajectory",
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
  {
    id: "devclaw-substage-failed",
    layer: "trajectory",
    content: "devclaw substage failure: a pipeline substage failed",
    patterns: [/\bsubstage\s+\S.*?\bfailed\b/i],
  },
];

/** First matching signature in layer order; null when no signature hits. */
export function classifyFailureSignature(text: string): FailureSignature | null {
  for (const signature of EXPERIENCE_SIGNATURES) {
    if (signature.patterns.some((pattern) => pattern.test(text))) return signature;
  }
  return null;
}

/** First matching layer in earliest-dominant order; null when no signature hits. */
export function classifyFailureLayer(text: string): FailureLayer | null {
  return classifyFailureSignature(text)?.layer ?? null;
}

/**
 * Parse `actor=<value>` from structured error context, preserving spaces inside
 * a role label (e.g. "TestAgent (Edith)"). Returns null when absent.
 */
export function parseActor(context: string): string | null {
  const match = /(?:^|[;\s])actor=([^;]+?)(?=\s+[A-Za-z][A-Za-z0-9_-]*=|;|$)/i.exec(context);
  const actor = match?.[1]?.trim();
  return actor !== undefined && actor.length > 0 ? actor : null;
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

interface LayerHit {
  signature: FailureSignature;
  count: number;
  actors: Set<string>;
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
  const errorHits = new Map<FailureLayer, LayerHit>();
  const stdoutHits = new Map<FailureLayer, LayerHit>();

  const record = (
    hits: Map<FailureLayer, LayerHit>,
    signature: FailureSignature,
    actor: string | null,
  ): void => {
    const current = hits.get(signature.layer);
    if (current === undefined) {
      hits.set(signature.layer, {
        signature,
        count: 1,
        actors: new Set(actor !== null ? [actor] : []),
      });
    } else {
      current.count += 1;
      if (actor !== null) current.actors.add(actor);
    }
  };

  for (const entry of trajectory.errors) {
    const signature = classifyFailureSignature(entry.error);
    if (signature !== null) record(errorHits, signature, parseActor(entry.context));
  }
  for (const line of trajectory.stdout) {
    const signature = classifyFailureSignature(line);
    if (signature !== null) record(stdoutHits, signature, parseActor(line));
  }

  const cards: MinedPattern[] = [];
  for (const layer of EXPERIENCE_LAYER_ORDER) {
    const errorHit = errorHits.get(layer);
    const stdoutHit = stdoutHits.get(layer);
    const hit = errorHit ?? stdoutHit;
    if (hit === undefined) continue;

    const fromErrors = errorHit !== undefined;
    const actors = [...hit.actors];
    cards.push({
      id: `${origin.runId}:${layer}`,
      type: layer,
      content: opts.contentOverrides?.[layer] ?? hit.signature.content,
      source: `experience-miner:${layer}:${hit.signature.id}`,
      frequency: hit.count,
      confidence: confidenceOf(layer, fromErrors),
      firstSeen: trajectory.timestamp,
      lastSeen: trajectory.timestamp,
      applicableSituation: `project=${trajectory.project} session=${trajectory.session} run=${origin.runId}`,
      failureLayer: layer,
      activationTiming: EXPERIENCE_LAYER_ACTIVATION[layer],
      scenarioKey: `${layer}:${hit.signature.id}`,
      originRuns: [origin],
      ...(actors.length > 0 ? { actors } : {}),
      verification: "unverified",
    });
  }
  return cards;
}
