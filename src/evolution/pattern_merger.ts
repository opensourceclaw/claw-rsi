import { MinedPattern, OriginRunRef } from "./types.js";

// ---------------------------------------------------------------------------
// PatternMerger — Merge, deduplicate, and generalize mined patterns from
// multiple mining sessions using Jaccard similarity.
// ---------------------------------------------------------------------------

export interface PatternMergerConfig {
  jaccardThreshold?: number;
  minConfidence?: number;
}

const DEFAULT_JACCARD_THRESHOLD = 0.7;
const DEFAULT_MIN_CONFIDENCE = 0.3;

function makeId(): string {
  return Math.random().toString(16).slice(2, 14);
}

/** S2 — union provenance/evidence refs without dropping the other side (B3). */
function unionStrings(a?: readonly string[], b?: readonly string[]): string[] {
  return Array.from(new Set([...(a ?? []), ...(b ?? [])]));
}

function unionOriginRuns(
  a?: readonly OriginRunRef[],
  b?: readonly OriginRunRef[],
): OriginRunRef[] {
  const byKey = new Map<string, OriginRunRef>();
  for (const ref of [...(a ?? []), ...(b ?? [])]) {
    byKey.set(`${ref.runId}|${ref.ledgerRef}`, ref);
  }
  return Array.from(byKey.values());
}

function carryS2Fields(target: MinedPattern, incoming: MinedPattern): void {
  if (target.failureLayer === undefined) target.failureLayer = incoming.failureLayer;
  if (target.activationTiming === undefined) target.activationTiming = incoming.activationTiming;
  if (target.scenarioKey === undefined) target.scenarioKey = incoming.scenarioKey;
  const origins = unionOriginRuns(target.originRuns, incoming.originRuns);
  if (origins.length > 0) target.originRuns = origins;
  const actors = unionStrings(target.actors, incoming.actors);
  if (actors.length > 0) target.actors = actors;
  const evidence = unionStrings(target.verificationEvidence, incoming.verificationEvidence);
  if (evidence.length > 0) target.verificationEvidence = evidence;
  const legacy = unionStrings(target.supportingEvidence, incoming.supportingEvidence);
  if (legacy.length > 0) target.supportingEvidence = legacy;
  const validated = Math.max(target.lastValidatedAt ?? 0, incoming.lastValidatedAt ?? 0);
  if (validated > 0) target.lastValidatedAt = validated;
  // v6.12 (SIM): never drop a prediction on merge; a completed backfill wins
  // over an unbackfilled record, otherwise the existing record is kept.
  if (target.prediction === undefined) {
    target.prediction = incoming.prediction;
  } else if (incoming.prediction?.backfilled === true && target.prediction.backfilled !== true) {
    target.prediction = incoming.prediction;
  }
  // Evidence-only promotion: provenance (originRuns) never changes verification.
  // v0.11: once a ledger projection exists, evidence cannot bypass the gate.
  if (
    target.verificationRecord === undefined &&
    (evidence.length > 0 || legacy.length > 0)
  ) {
    target.verification = "verified";
  }
}

export class PatternMerger {
  private jaccardThreshold: number;
  private minConfidence: number;

  constructor(config?: PatternMergerConfig) {
    this.jaccardThreshold = config?.jaccardThreshold ?? DEFAULT_JACCARD_THRESHOLD;
    this.minConfidence = config?.minConfidence ?? DEFAULT_MIN_CONFIDENCE;
  }

  // -----------------------------------------------------------------------
  // Jaccard similarity
  // -----------------------------------------------------------------------

  /**
   * Compute Jaccard similarity between two strings by tokenizing into words,
   * lowercasing, filtering out short tokens (length <= 2), then computing
   * |intersection| / |union|. Returns a value in [0, 1].
   */
  jaccardSimilarity(a: string, b: string): number {
    const tokenize = (s: string): Set<string> => {
      const tokens = s
        .toLowerCase()
        .split(/[^a-zA-Z0-9_]+/)
        .filter((t) => t.length > 2);
      return new Set(tokens);
    };

    const setA = tokenize(a);
    const setB = tokenize(b);

    if (setA.size === 0 && setB.size === 0) return 1;
    if (setA.size === 0 || setB.size === 0) return 0;

    // Intersection
    let intersection = 0;
    for (const token of setA) {
      if (setB.has(token)) intersection++;
    }

    const union = setA.size + setB.size - intersection;
    return union === 0 ? 0 : intersection / union;
  }

  // -----------------------------------------------------------------------
  // Merge
  // -----------------------------------------------------------------------

  /**
   * Merge an incoming batch of patterns into an existing library.
   *
   * For each incoming pattern, find the best matching existing pattern by
   * Jaccard similarity. If similarity >= threshold:
   *   - Combine frequencies (existing.freq + incoming.freq)
   *   - Keep the max confidence
   *   - Update lastSeen to the later timestamp
   *   - Skip if the merged result falls below minConfidence or freq < 1
   * Otherwise:
   *   - Add the incoming pattern as a new entry with a fresh ID.
   */
  merge(existing: MinedPattern[], incoming: MinedPattern[]): MinedPattern[] {
    const merged = [...existing.map((p) => ({ ...p }))]; // shallow clone
    const usedIndices = new Set<number>();

    for (const inc of incoming) {
      let bestIdx = -1;
      let bestSimilarity = 0;

      for (let i = 0; i < merged.length; i++) {
        // Only consider each existing pattern once per call for merging.
        // S2: never merge across failure layers/types — identical wording in a
        // different layer is a different card, not a recurrence.
        if (usedIndices.has(i)) continue;
        if (merged[i].type !== inc.type) continue;
        // v0.11: different scenarioKeys never merge, even with identical text;
        // the same scenarioKey is the identity and merges regardless of wording.
        if (
          inc.scenarioKey !== undefined &&
          merged[i].scenarioKey !== undefined &&
          merged[i].scenarioKey !== inc.scenarioKey
        ) {
          continue;
        }
        const sameScenario =
          inc.scenarioKey !== undefined && merged[i].scenarioKey === inc.scenarioKey;
        const sim = sameScenario ? 1 : this.jaccardSimilarity(inc.content, merged[i].content);
        if (sim > bestSimilarity) {
          bestSimilarity = sim;
          bestIdx = i;
        }
      }

      if (bestIdx >= 0 && bestSimilarity >= this.jaccardThreshold) {
        // Merge into the existing pattern
        const existingPattern = merged[bestIdx];
        existingPattern.frequency += inc.frequency;
        existingPattern.confidence = Math.max(existingPattern.confidence, inc.confidence);
        existingPattern.lastSeen = Math.max(existingPattern.lastSeen, inc.lastSeen);
        // S2 (B3): incoming provenance/evidence must not be dropped on merge.
        carryS2Fields(existingPattern, inc);

        // Skip if below thresholds
        if (
          existingPattern.confidence < this.minConfidence ||
          existingPattern.frequency < 1
        ) {
          // Remove the weak merged pattern
          merged.splice(bestIdx, 1);
        } else {
          usedIndices.add(bestIdx);
        }
      } else {
        // No good match — add as a new pattern with fresh ID (arrays copied so
        // later merges cannot alias the incoming card).
        merged.push({
          ...inc,
          id: makeId(),
          ...(inc.originRuns !== undefined ? { originRuns: [...inc.originRuns] } : {}),
          ...(inc.prediction !== undefined
            ? {
                prediction: {
                  ...inc.prediction,
                  predictedTaskIds: [...inc.prediction.predictedTaskIds],
                  ...(inc.prediction.fixedIds !== undefined ? { fixedIds: [...inc.prediction.fixedIds] } : {}),
                  ...(inc.prediction.missedIds !== undefined ? { missedIds: [...inc.prediction.missedIds] } : {}),
                },
              }
            : {}),
          ...(inc.verificationEvidence !== undefined
            ? { verificationEvidence: [...inc.verificationEvidence] }
            : {}),
          ...(inc.supportingEvidence !== undefined
            ? { supportingEvidence: [...inc.supportingEvidence] }
            : {}),
          ...(inc.actors !== undefined ? { actors: [...inc.actors] } : {}),
        });
      }
    }

    return merged;
  }

  // -----------------------------------------------------------------------
  // Generalize
  // -----------------------------------------------------------------------

  /**
   * Given an array of similar patterns (same type, Jaccard > 0.5 but
   * below threshold), attempt to create a single generalized pattern by
   * replacing specific values (URLs, numbers, identifiers) with generic
   * placeholders.
   *
   * Returns the generalized pattern, or null if generalization is not
   * possible (e.g. fewer than 2 patterns, not of the same type, or no
   * variable segments detected).
   */
  generalize(similar: MinedPattern[]): MinedPattern | null {
    if (similar.length < 2) return null;

    const type = similar[0].type;
    // All must share the same type
    if (!similar.every((p) => p.type === type)) return null;

    const contents = similar.map((p) => p.content);

    // Tokenize each content string into words
    const tokenized: string[][] = contents.map((c) =>
      c.split(/(\s+)/).filter((t) => t.trim().length > 0),
    );

    // Find the minimum token count across all content strings
    const minLen = Math.min(...tokenized.map((t) => t.length));
    if (minLen === 0) return null;

    // For each token position, check whether tokens differ
    const generalizedTokens: string[] = [];
    let hasVariableSegment = false;

    for (let pos = 0; pos < minLen; pos++) {
      const tokensAtPos = new Set(tokenized.map((t) => t[pos]));

      if (tokensAtPos.size === 1) {
        // All the same — keep as-is
        generalizedTokens.push(tokenized[0][pos]);
      } else {
        // Tokens differ — try to classify the specific value
        const sample = tokenized[0][pos];
        if (/^https?:\/\/[^\s]+$/.test(sample)) {
          generalizedTokens.push("<url>");
        } else if (/^\d+([.,]\d+)?$/.test(sample)) {
          generalizedTokens.push("<number>");
        } else if (/^[A-Z][a-z]+|[A-Z]+$/.test(sample) && sample.length > 2) {
          generalizedTokens.push("<name>");
        } else if (/^["'].*["']$/.test(sample) || /^`.*`$/.test(sample)) {
          generalizedTokens.push("<string>");
        } else if (/^[a-z_]\w*$/.test(sample)) {
          generalizedTokens.push("<param>");
        } else {
          // Keep as-is if we cannot classify
          generalizedTokens.push(tokenized[0][pos]);
        }
        hasVariableSegment = true;
      }
    }

    if (!hasVariableSegment) return null;

    const generalizedContent = generalizedTokens.join("");

    // Compute combined frequency and best confidence
    const totalFrequency = similar.reduce((sum, p) => sum + p.frequency, 0);
    const maxConfidence = Math.max(...similar.map((p) => p.confidence));
    const earliestSeen = Math.min(...similar.map((p) => p.firstSeen));
    const latestSeen = Math.max(...similar.map((p) => p.lastSeen));

    const originRuns = similar.reduce<OriginRunRef[]>(
      (acc, p) => unionOriginRuns(acc, p.originRuns),
      [],
    );
    const verificationEvidence = similar.reduce<string[]>(
      (acc, p) => unionStrings(acc, p.verificationEvidence),
      [],
    );
    const supportingEvidence = similar.reduce<string[]>(
      (acc, p) => unionStrings(acc, p.supportingEvidence),
      [],
    );
    const actors = similar.reduce<string[]>((acc, p) => unionStrings(acc, p.actors), []);
    const sameLayer = similar.every((p) => p.failureLayer === similar[0].failureLayer);
    const sameTiming = similar.every((p) => p.activationTiming === similar[0].activationTiming);
    const sameScenario = similar.every((p) => p.scenarioKey === similar[0].scenarioKey);

    return {
      id: makeId(),
      type,
      content: generalizedContent,
      source: similar[0].source, // keep source from first (more established)
      frequency: totalFrequency,
      confidence: maxConfidence,
      firstSeen: earliestSeen,
      lastSeen: latestSeen,
      ...(sameLayer && similar[0].failureLayer !== undefined
        ? { failureLayer: similar[0].failureLayer }
        : {}),
      ...(sameTiming && similar[0].activationTiming !== undefined
        ? { activationTiming: similar[0].activationTiming }
        : {}),
      ...(sameScenario && similar[0].scenarioKey !== undefined
        ? { scenarioKey: similar[0].scenarioKey }
        : {}),
      ...(originRuns.length > 0 ? { originRuns } : {}),
      ...(actors.length > 0 ? { actors } : {}),
      ...(verificationEvidence.length > 0 ? { verificationEvidence } : {}),
      ...(supportingEvidence.length > 0 ? { supportingEvidence } : {}),
    };
  }
}
