/**
 * claw-rsi S3 — pre-scorer leakage screen (RRSI admission-gate lesson).
 *
 * Runs BEFORE ProposalScorer: a candidate that encodes task/session-specific
 * content is flagged and withheld from scoring. This is deliberately a
 * rules+heuristics screen — uncertain hits are FLAGGED, never silently dropped.
 */

import { LEAKAGE_BENCHMARK_MARKERS } from "./proposal_validator.js";
import type { EvoProposal } from "./types.js";

/** Task/session/run-specific signatures (conservative defaults). */
export const TASK_SPECIFIC_PATTERNS: readonly RegExp[] = [
  /\brun[-_][A-Za-z0-9-]{6,}\b/i,
  /\btask[-_][A-Za-z0-9-]{6,}\b/i,
  /\bsession[-_][A-Za-z0-9-]{6,}\b/i,
  /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/,
];

export interface LeakageScreenResult {
  status: "clear" | "flagged";
  matches: string[];
  reason?: string;
}

export interface LeakageScreenOptions {
  /** Override the benchmark marker list (defaults to the validator's list). */
  markers?: readonly string[];
  /** Override/extend the task-specific regex list. */
  patterns?: readonly RegExp[];
}

export function screenForTaskSpecificContent(
  text: string,
  opts: LeakageScreenOptions = {},
): LeakageScreenResult {
  const haystack = text.toLowerCase();
  const markers = opts.markers ?? LEAKAGE_BENCHMARK_MARKERS;
  const patterns = opts.patterns ?? TASK_SPECIFIC_PATTERNS;

  const matches: string[] = [];
  for (const marker of markers) {
    if (marker.length > 0 && haystack.includes(marker.toLowerCase())) matches.push(marker);
  }
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match !== null) matches.push(match[0]);
  }

  const unique = Array.from(new Set(matches));
  return unique.length > 0
    ? {
        status: "flagged",
        matches: unique,
        reason: `task/session-specific content: ${unique.join(", ")}`,
      }
    : { status: "clear", matches: [] };
}

export interface FlaggedProposal {
  proposal: EvoProposal;
  screen: LeakageScreenResult;
}

export interface PreScorerScreenResult {
  /** Proposals safe to score. */
  allowed: EvoProposal[];
  /** Proposals withdrawn from scoring (kept for audit — never silently dropped). */
  flagged: FlaggedProposal[];
}

/** Screen title+rationale before scoring. Ordering is the caller's contract. */
export function screenProposalsBeforeScoring(
  proposals: ReadonlyArray<EvoProposal>,
  opts: LeakageScreenOptions = {},
): PreScorerScreenResult {
  const allowed: EvoProposal[] = [];
  const flagged: FlaggedProposal[] = [];
  for (const proposal of proposals) {
    const screen = screenForTaskSpecificContent(`${proposal.title}\n${proposal.rationale}`, opts);
    if (screen.status === "flagged") flagged.push({ proposal, screen });
    else allowed.push(proposal);
  }
  return { allowed, flagged };
}
