/**
 * claw-rsi S2 — reuse-time reference injection + sandbox-backed verification.
 *
 * The next run consumes stored cards through `buildReferenceInjection`, which
 * always carries the mandatory re-verify notice (P3 discipline). Promotion uses
 * the sandbox measure ledger as the evidence source — the spike's synthetic
 * `reverify:*` refs are replaced by real `rsi-measure-runs.json#<contrastId>`.
 */

import { loadMeasureRuns } from "../sandbox/run-ledger.js";
import {
  PATTERN_REVERIFY_NOTICE,
  patternVerification,
  type PatternLibrary,
  type PatternVerifyResult,
  type PatternVerifyStatus,
} from "./pattern_library.js";
import type { FailureLayer, MinedPattern, OriginRunRef } from "./types.js";

export interface ExperienceReference {
  cardId: string;
  failureLayer: FailureLayer;
  content: string;
  verification: "verified" | "unverified";
  originRuns: OriginRunRef[];
  notice: string;
}

/**
 * Build the next-run reference block for experience cards. Only cards carrying
 * a `failureLayer` are eligible. Every entry carries the re-verify notice; no
 * card is silently promoted by being referenced.
 */
export function buildReferenceInjection(
  library: PatternLibrary,
  opts: { layers?: readonly FailureLayer[]; limit?: number } = {},
): ExperienceReference[] {
  const limit = Math.max(0, opts.limit ?? 10);
  const layers = opts.layers;
  const cards = library
    .getAll()
    .filter(
      (card): card is MinedPattern & { failureLayer: FailureLayer } =>
        card.failureLayer !== undefined &&
        (layers === undefined || layers.includes(card.failureLayer)),
    );

  const out: ExperienceReference[] = [];
  for (const card of cards.slice(0, limit)) {
    const ref = library.reference(card.id);
    if (ref === null) continue;
    out.push({
      cardId: card.id,
      failureLayer: card.failureLayer,
      content: card.content,
      verification: patternVerification(card),
      originRuns: card.originRuns ?? [],
      notice: ref.notice,
    });
  }
  return out;
}

export type SandboxVerifyStatus = PatternVerifyStatus | "no-evidence";

export interface SandboxVerifyResult {
  status: SandboxVerifyStatus;
  card?: MinedPattern;
  layer?: FailureLayer;
  /** Evidence ref used (present when a measured contrast was found). */
  evidenceRef?: string;
}

/**
 * Verify a card using the real sandbox measure ledger. A measured contrast is
 * the source; without one the call returns `no-evidence` and changes nothing
 * (never fabricates a `reverify:*` ref).
 */
export function verifyWithSandboxEvidence(
  library: PatternLibrary,
  cardId: string,
  workspace: string,
  opts: {
    proposalId?: string;
    humanConfirmed?: boolean;
    now?: () => number;
  } = {},
): SandboxVerifyResult {
  const runs = loadMeasureRuns(workspace).filter(
    (entry) =>
      entry.outcome === "measured" &&
      entry.contrast !== undefined &&
      (opts.proposalId === undefined || entry.contrast.proposalId === opts.proposalId),
  );
  const latest = runs[runs.length - 1];
  if (latest?.contrast === undefined) return { status: "no-evidence" };

  const evidenceRef = `rsi-measure-runs.json#${latest.contrast.contrastId}`;
  const result: PatternVerifyResult = library.verify(cardId, evidenceRef, {
    ...(opts.humanConfirmed !== undefined ? { humanConfirmed: opts.humanConfirmed } : {}),
    ...(opts.now !== undefined ? { now: opts.now } : {}),
  });
  return { ...result, evidenceRef };
}

/** Re-exported so consumers do not import the notice from two places. */
export { PATTERN_REVERIFY_NOTICE };
