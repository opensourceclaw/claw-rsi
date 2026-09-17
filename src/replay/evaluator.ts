/**
 * claw-rsi v6.0.0-beta.2 — Offline Replay Evaluator (design §2, APPROVED).
 *
 * Scores candidate strategies on a FIXED history, zero execution cost:
 *   V = quality − β₁·cost + β₂·throughput
 *
 * Absence discipline (design §2.4): a missing term is an explicit null with
 * counting, NEVER 0 or an estimate; `effect === null` records are excluded
 * from the quality mean (filling 0 would silently dilute it). All candidates
 * are scored on the same data face, so comparisons stay valid.
 *
 * PURE MODULE (design §5): no fs, no child_process, no rsi_loop / proposer /
 * verifier imports — the zero-execution-cost proof is enforced by tests over
 * this file's import face and by runtime spies on the real execution entries.
 * No candidate selection/deployment happens here: `bestCandidateId` is a
 * REPORT FIELD, not an action (beta.2 boundary).
 */

import type { AcceptanceCost } from "../diagnostics/budget.js";
import { DECISION_POINT_ID_LIST } from "./types.js";
import type { DecisionChoice, DecisionPointId } from "./types.js";
import { getDecisionPoint } from "./decision-points.js";

// ── β coefficients ──────────────────────────────────────────────────────────
//
// HONESTY DECLARATION (design §6.2, review C-3): β has NO existing constant to
// anchor on — these are explicitly-labeled DESIGN constants, NOT parameters
// extracted from the implementation. They were derived under the conservative
// rule that efficiency terms must never overwhelm the quality term
// (quality ∈ [−1, 1]; rsi-native cost units are typically O(1–10), so
// β₁ = 0.1 keeps the penalty within ~one quality step). Do NOT present them as
// measured values; calibration belongs to the rc.1 governance gate.

/** Cost penalty per rsi-native cost unit (cycles + attempts). Design constant — see note above. */
export const REPLAY_BETA_COST_DEFAULT = 0.1;
/** Throughput reward (improved outcomes per decision round). Design constant — see note above. */
export const REPLAY_BETA_THROUGHPUT_DEFAULT = 0.05;

/** Decision points that CANNOT be replayed in beta.2 (decision context not recorded; same root cause as beta.1 `coverage: 0`). */
export const NON_REPLAYABLE_DECISION_POINTS: readonly DecisionPointId[] = [
  "scoring-weights",
  "verification-strength",
  "rollback-threshold",
];

/** Structured self-disclosure attached when the host-tokens caliber is in use (review OQ-1 ruling: the score must not look trustworthy under an uncalibrated caliber). */
export const HOST_TOKENS_CALIBER_NOTE =
  "β₁ is not calibrated for the host-tokens cost caliber (calibration deferred to the rc.1 governance gate) — treat this score as provisional under that caliber";

// ── Types ───────────────────────────────────────────────────────────────────

export interface ReplayCandidate {
  candidateId: string;
  /** Explicit per-point strategy choices; points omitted resolve to the current-strategy default (beta.1 registry). */
  strategies?: readonly DecisionChoice[];
}

export interface ReplayEvaluatorInput {
  /** Raw history records (e.g. parsed rsi-history.json). Malformed entries are ignored with a warning. */
  records: readonly unknown[];
  /** Acceptance-cost records (budget.ts face). Absent/empty = no cost data — cost term is N/A. */
  costRecords?: readonly AcceptanceCost[];
  candidates: readonly ReplayCandidate[];
  /** Which candidate is "current" (must be present in candidates for deltaVsCurrent). Default "current". */
  currentCandidateId?: string;
  betas?: { cost?: number; throughput?: number };
}

export interface CandidateScore {
  candidateId: string;
  quality: number | null;
  cost: number | null;
  throughput: number | null;
  v: number | null;
  /** Decision rounds the candidate's strategy implies over the fixed history (batching replay). */
  rounds: number;
  costCaliber: CostCaliber;
  /** Non-replayable points this candidate explicitly targets — its intent cannot be honored in beta.2. */
  nonReplayableDimensions: DecisionPointId[];
}

export type CostCaliber = "rsi-native" | "host-tokens" | null;

export interface ReplayEvaluationReport {
  terms: {
    quality: { value: number | null; evaluated: number; excluded: number };
    cost: { value: number | null; evaluated: number; excluded: number; caliber: CostCaliber; caliberNote: string | null };
    throughput: { productiveOutcomes: number | null; available: boolean };
  };
  missing: Array<"quality" | "cost" | "throughput">;
  candidates: CandidateScore[];
  bestCandidateId: string | null;
  currentCandidateId: string | null;
  deltaVsCurrent: number | null;
  warnings: string[];
}

// ── Internal helpers ────────────────────────────────────────────────────────

const SCORABLE_EFFECTS = ["improved", "neutral", "regressed"] as const;
type ScorableEffect = (typeof SCORABLE_EFFECTS)[number];

/** Ordinal embedding of the existing threshold-qualified ternary (effect-tracker.ts:53/:226-231). */
const OUTCOME_SCORES: Record<ScorableEffect, number> = { improved: 1, neutral: 0, regressed: -1 };

interface ValidRecord {
  proposalId: string;
  recordedAt: number;
  effect: ScorableEffect | null;
}

function validRecordOf(raw: unknown): ValidRecord | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.proposalId !== "string" || record.proposalId.length === 0) return null;
  if (typeof record.recordedAt !== "number" || !Number.isFinite(record.recordedAt)) return null;
  let effect: ScorableEffect | null = null;
  const rawEffect = record.effect;
  if (typeof rawEffect === "object" && rawEffect !== null) {
    const value = (rawEffect as Record<string, unknown>).effect;
    if (typeof value === "string" && (SCORABLE_EFFECTS as readonly string[]).includes(value)) {
      effect = value as ScorableEffect;
    }
  }
  return { proposalId: record.proposalId, recordedAt: record.recordedAt, effect };
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function resolveChoice(candidate: ReplayCandidate, point: DecisionPointId): DecisionChoice {
  const explicit = (candidate.strategies ?? []).find(
    (choice) => choice.decisionPoint === point,
  );
  return explicit ?? getDecisionPoint(point).defaultChoice();
}

function numericField(choice: DecisionChoice, field: string): number {
  const value = (choice as unknown as Record<string, unknown>)[field];
  return typeof value === "number" && Number.isFinite(value) ? value : 1;
}

/** Decision rounds implied by the candidate's replayable points over the fixed history (design §2.3). */
function computeRounds(candidate: ReplayCandidate, historySize: number): number {
  if (historySize === 0) return 0;
  const maxPerCycle = Math.max(1, Math.floor(numericField(resolveChoice(candidate, "proposal-selection"), "maxPerCycle")));
  const concurrent = Math.max(1, Math.floor(numericField(resolveChoice(candidate, "batch-parallelism"), "concurrentBatches")));
  const batches = Math.ceil(historySize / maxPerCycle);
  return Math.max(1, Math.ceil(batches / concurrent));
}

// ── Evaluator ───────────────────────────────────────────────────────────────

export function evaluateReplay(input: ReplayEvaluatorInput): ReplayEvaluationReport {
  const betaCost = input.betas?.cost ?? REPLAY_BETA_COST_DEFAULT;
  const betaThroughput = input.betas?.throughput ?? REPLAY_BETA_THROUGHPUT_DEFAULT;

  // ── Validate + deterministically order the fixed history ──
  const warnings = new Set<string>();
  const valid: ValidRecord[] = [];
  for (const raw of input.records) {
    const record = validRecordOf(raw);
    if (record === null) {
      warnings.add("malformed history record ignored (requires string proposalId + numeric recordedAt)");
      continue;
    }
    valid.push(record);
  }
  const qualityOrder = [...valid].sort((a, b) =>
    a.proposalId < b.proposalId ? -1 : a.proposalId > b.proposalId ? 1 : 0,
  );
  const streamOrder = [...valid].sort((a, b) =>
    a.recordedAt !== b.recordedAt ? a.recordedAt - b.recordedAt : a.proposalId < b.proposalId ? -1 : 1,
  );

  // ── Quality term (data face; exclusions counted, never filled) ──
  let qualitySum = 0;
  let qualityEvaluated = 0;
  for (const record of qualityOrder) {
    if (record.effect === null) continue;
    qualitySum += OUTCOME_SCORES[record.effect];
    qualityEvaluated += 1;
  }
  const qualityExcluded = valid.length - qualityEvaluated;
  const quality = qualityEvaluated > 0 ? round6(qualitySum / qualityEvaluated) : null;

  // ── Cost term (one caliber for the whole cohort — never mixed) ──
  const costRecords = [...(input.costRecords ?? [])].sort((a, b) =>
    a.cardId !== b.cardId ? (a.cardId < b.cardId ? -1 : 1) : a.recordedAt < b.recordedAt ? -1 : 1,
  );
  const allHaveTokens =
    costRecords.length > 0 &&
    costRecords.every((record) => typeof record.tokens === "number" && Number.isFinite(record.tokens));
  const costCaliber: CostCaliber = costRecords.length === 0 ? null : allHaveTokens ? "host-tokens" : "rsi-native";

  let costSum = 0;
  let costEvaluated = 0;
  let costExcluded = 0;
  for (const record of costRecords) {
    const value =
      costCaliber === "host-tokens"
        ? (record.tokens as number)
        : record.cycles + record.attempts;
    if (!Number.isFinite(value)) {
      costExcluded += 1;
      continue;
    }
    costSum += value;
    costEvaluated += 1;
  }
  const cost = costEvaluated > 0 ? round6(costSum / costEvaluated) : null;
  const caliberNote = costCaliber === "host-tokens" ? HOST_TOKENS_CALIBER_NOTE : null;

  // ── Throughput face (productive outcomes); rounds are per-candidate ──
  const throughputAvailable = qualityEvaluated > 0;
  const productiveOutcomes = throughputAvailable
    ? qualityOrder.filter((record) => record.effect === "improved").length
    : null;

  // ── Candidates (sorted by id; argmax is a report field only) ──
  const candidates = [...input.candidates].sort((a, b) =>
    a.candidateId < b.candidateId ? -1 : a.candidateId > b.candidateId ? 1 : 0,
  );
  const scores: CandidateScore[] = candidates.map((candidate) => {
    const rounds = computeRounds(candidate, streamOrder.length);
    const throughput = throughputAvailable && rounds > 0 ? round6(productiveOutcomes! / rounds) : null;
    const v =
      quality !== null
        ? round6(quality - betaCost * (cost ?? 0) + betaThroughput * (throughput ?? 0))
        : null;
    const nonReplayableDimensions = DECISION_POINT_ID_LIST.filter(
      (point) =>
        NON_REPLAYABLE_DECISION_POINTS.includes(point) &&
        (candidate.strategies ?? []).some((choice) => choice.decisionPoint === point),
    );
    return {
      candidateId: candidate.candidateId,
      quality,
      cost,
      throughput,
      v,
      rounds,
      costCaliber,
      nonReplayableDimensions,
    };
  });

  let bestCandidateId: string | null = null;
  let bestValue: number | null = null;
  for (const score of scores) {
    if (score.v === null) continue;
    if (bestValue === null || score.v > bestValue) {
      bestValue = score.v;
      bestCandidateId = score.candidateId;
    }
  }

  const requestedCurrent = input.currentCandidateId ?? "current";
  const currentScore = scores.find((score) => score.candidateId === requestedCurrent) ?? null;
  const deltaVsCurrent =
    currentScore && currentScore.v !== null && bestValue !== null
      ? round6(bestValue - currentScore.v)
      : null;

  const missing: Array<"quality" | "cost" | "throughput"> = [];
  if (quality === null) missing.push("quality");
  if (cost === null) missing.push("cost");
  if (!throughputAvailable) missing.push("throughput");

  return {
    terms: {
      quality: { value: quality, evaluated: qualityEvaluated, excluded: qualityExcluded },
      cost: { value: cost, evaluated: costEvaluated, excluded: costExcluded, caliber: costCaliber, caliberNote },
      throughput: { productiveOutcomes, available: throughputAvailable },
    },
    missing,
    candidates: scores,
    bestCandidateId,
    currentCandidateId: currentScore ? requestedCurrent : null,
    deltaVsCurrent,
    warnings: [...warnings].sort(),
  };
}
