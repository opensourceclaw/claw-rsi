/**
 * claw-rsi v6.12 — SIM pre-registered prediction ledger (arXiv 2611.18856 §4-2).
 *
 * Propose stage: a candidate records `predictedTaskIds` BEFORE evaluation.
 * Verify stage: fixed/missed are backfilled after the run. The ledger is the
 * durable, append-only source; `backfilled` distinguishes an honest backfill
 * from a missing one.
 *
 * Discipline (mirrors the family's acceptance-trailer gate):
 *  - missing prediction does NOT block proposing;
 *  - promotion-class decisions require `backfilled === true`;
 *  - default activation is OBSERVE: warn + escape-log, never block; enforce
 *    needs a separate ruling after observations accrue.
 *
 * Admission bound is untouched: predictions are selector evidence
 * (`summarizePredictionEvidence`), never an input to the Hoeffding criterion.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { CandidatePrediction } from "./types.js";

export const PREDICTIONS_RELPATH = path.join(".devclaw", "rsi-predictions.jsonl");
export const PREDICTION_GATE_ESCAPE_KIND = "prediction-not-backfilled";

export type PredictionGateActivation = "off" | "observe" | "enforce";

export interface PredictedRecord {
  type: "predicted";
  proposalId: string;
  predictedTaskIds: string[];
  at: number;
}

export interface BackfilledRecord {
  type: "backfilled";
  proposalId: string;
  fixedIds: string[];
  missedIds: string[];
  at: number;
}

export type PredictionRecord = PredictedRecord | BackfilledRecord;

export function predictionsPath(workspace: string = process.cwd()): string {
  return path.join(workspace, PREDICTIONS_RELPATH);
}

function normalizeIds(value: unknown, field: string, allowEmpty: boolean): string[] {
  if (!Array.isArray(value)) throw new RangeError(`${field} must be an array of task ids`);
  const ids: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string" || entry.trim().length === 0) {
      throw new RangeError(`${field} must contain non-empty strings`);
    }
    const id = entry.trim();
    if (!ids.includes(id)) ids.push(id);
  }
  if (!allowEmpty && ids.length === 0) throw new RangeError(`${field} must be non-empty`);
  return ids;
}

function requireProposalId(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RangeError("proposalId must be a non-empty string");
  }
  return value.trim();
}

function readRecords(workspace: string): PredictionRecord[] {
  let raw: string;
  try {
    raw = fs.readFileSync(predictionsPath(workspace), "utf-8");
  } catch {
    return [];
  }
  const records: PredictionRecord[] = [];
  for (const line of raw.split(/\r?\n/)) {
    if (line.trim().length === 0) continue;
    try {
      const parsed = JSON.parse(line) as PredictionRecord;
      if (parsed && typeof parsed === "object" && (parsed.type === "predicted" || parsed.type === "backfilled")) {
        records.push(parsed);
      }
    } catch {
      // tolerant: a corrupt line is skipped, never fatal
    }
  }
  return records;
}

function appendRecord(workspace: string, record: PredictionRecord): void {
  const file = predictionsPath(workspace);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(record)}\n`, "utf-8");
}

function mergeRecords(records: readonly PredictionRecord[]): Map<string, CandidatePrediction> {
  const out = new Map<string, CandidatePrediction>();
  for (const record of records) {
    if (record.type === "predicted") {
      out.set(record.proposalId, {
        predictedTaskIds: record.predictedTaskIds,
        backfilled: false,
        predictedAt: record.at,
      });
      continue;
    }
    const base = out.get(record.proposalId);
    if (base === undefined) continue; // backfill without prediction — ignored (no fabrication)
    out.set(record.proposalId, {
      ...base,
      fixedIds: record.fixedIds,
      missedIds: record.missedIds,
      backfilled: true,
      backfilledAt: record.at,
    });
  }
  return out;
}

/** Pre-register a prediction. Append-only; a duplicate proposalId is rejected. */
export function recordPrediction(
  workspace: string,
  input: { proposalId: string; predictedTaskIds: string[]; now?: number },
): CandidatePrediction {
  const proposalId = requireProposalId(input.proposalId);
  const predictedTaskIds = normalizeIds(input.predictedTaskIds, "predictedTaskIds", false);
  const existing = mergeRecords(readRecords(workspace));
  if (existing.has(proposalId)) {
    throw new RangeError(`prediction already recorded for proposal ${proposalId} (append-only)`);
  }
  const at = input.now ?? Date.now();
  appendRecord(workspace, { type: "predicted", proposalId, predictedTaskIds, at });
  return { predictedTaskIds, backfilled: false, predictedAt: at };
}

/**
 * Backfill fixed/missed after evaluation. Validation: every id is in the
 * prediction, fixed ∩ missed = ∅, and fixed ∪ missed = predicted (complete
 * partition). A missed entry is preserved, never dropped.
 */
export function backfillPrediction(
  workspace: string,
  input: { proposalId: string; fixedIds: string[]; missedIds: string[]; now?: number },
): CandidatePrediction {
  const proposalId = requireProposalId(input.proposalId);
  const fixedIds = normalizeIds(input.fixedIds, "fixedIds", true);
  const missedIds = normalizeIds(input.missedIds, "missedIds", true);
  const existing = mergeRecords(readRecords(workspace));
  const base = existing.get(proposalId);
  if (base === undefined) throw new RangeError(`no prediction recorded for proposal ${proposalId}`);
  if (base.backfilled) throw new RangeError(`prediction already backfilled for proposal ${proposalId}`);

  const predicted = new Set(base.predictedTaskIds);
  const fixed = new Set(fixedIds);
  const missed = new Set(missedIds);
  for (const id of fixed) {
    if (!predicted.has(id)) throw new RangeError(`fixedId ${id} is not in predictedTaskIds`);
  }
  for (const id of missed) {
    if (!predicted.has(id)) throw new RangeError(`missedId ${id} is not in predictedTaskIds`);
  }
  for (const id of fixed) {
    if (missed.has(id)) throw new RangeError(`task ${id} cannot be both fixed and missed`);
  }
  const union = new Set([...fixed, ...missed]);
  if (union.size !== predicted.size) {
    const unclassified = [...predicted].filter((id) => !union.has(id));
    throw new RangeError(`backfill incomplete — unclassified predicted ids: ${unclassified.join(", ")}`);
  }

  const at = input.now ?? Date.now();
  appendRecord(workspace, { type: "backfilled", proposalId, fixedIds, missedIds, at });
  return { ...base, fixedIds, missedIds, backfilled: true, backfilledAt: at };
}

/** Read the merged prediction view (tolerant; malformed lines skipped). */
export function readPredictions(workspace: string): Map<string, CandidatePrediction> {
  return mergeRecords(readRecords(workspace));
}

/**
 * Propose-stage helper: pre-register the same evolve-set prediction for every
 * generated candidate BEFORE validation/evaluation. Idempotent — a proposal
 * already carrying a record keeps it (no duplicate append).
 */
export function registerProposalPredictions(
  workspace: string,
  proposals: readonly { id: string }[],
  predictedTaskIds: string[],
  now?: number,
): CandidatePrediction[] {
  const ids = normalizeIds(predictedTaskIds, "predictedTaskIds", false);
  const existing = mergeRecords(readRecords(workspace));
  const out: CandidatePrediction[] = [];
  for (const proposal of proposals) {
    const already = existing.get(proposal.id);
    if (already !== undefined) {
      out.push(already);
      continue;
    }
    out.push(recordPrediction(workspace, { proposalId: proposal.id, predictedTaskIds: ids, now }));
  }
  return out;
}

/**
 * Selector calibration evidence from BACKFILLED predictions only. Zero
 * denominator ⇒ null (never a fabricated rate). This is selector input; it
 * never changes the admission (Hoeffding) criterion.
 */
export function summarizePredictionEvidence(
  predictions: Iterable<CandidatePrediction>,
): { predicted: number; fixed: number; missed: number; hitRate: number | null } {
  let predicted = 0;
  let fixed = 0;
  let missed = 0;
  for (const prediction of predictions) {
    if (prediction.backfilled !== true) continue;
    predicted += prediction.predictedTaskIds.length;
    fixed += prediction.fixedIds?.length ?? 0;
    missed += prediction.missedIds?.length ?? 0;
  }
  return { predicted, fixed, missed, hitRate: predicted > 0 ? fixed / predicted : null };
}

/** Gate activation: env `RSI_PREDICTION_GATE` ∈ off|observe|enforce; default observe. */
export function predictionGateActivation(
  env: NodeJS.ProcessEnv = process.env,
): PredictionGateActivation {
  const raw = env.RSI_PREDICTION_GATE;
  if (raw === "off" || raw === "enforce") return raw;
  return "observe";
}

export interface PredictionGateOutcome {
  allowed: boolean;
  warned: boolean;
  reason: string;
  activation: PredictionGateActivation;
}

function appendPredictionGateLog(input: {
  gateHome: string;
  subjectId: string;
  reason: string;
  activation: PredictionGateActivation;
}): void {
  try {
    fs.mkdirSync(input.gateHome, { recursive: true });
    const record = {
      kind: PREDICTION_GATE_ESCAPE_KIND,
      at: new Date().toISOString(),
      repo: path.resolve(process.cwd()),
      subjectId: input.subjectId,
      reason: input.reason,
      mode: input.activation,
    };
    fs.appendFileSync(
      path.join(input.gateHome, "escape-log.jsonl"),
      `${JSON.stringify(record)}\n`,
      "utf-8",
    );
  } catch (err) {
    console.warn(`[prediction-gate] failed to append escape log: ${String(err)}`);
  }
}

/**
 * Promotion gate: only a backfilled prediction may promote. Observe (default)
 * warns + escape-logs but allows; enforce blocks; off skips evaluation.
 */
export function evaluatePredictionPromotionGate(input: {
  subjectId: string;
  prediction?: CandidatePrediction;
  activation?: PredictionGateActivation;
  gateHome?: string;
}): PredictionGateOutcome {
  const activation = input.activation ?? predictionGateActivation();
  if (activation === "off") {
    return { allowed: true, warned: false, reason: "gate activation off", activation };
  }
  if (input.prediction?.backfilled === true) {
    return { allowed: true, warned: false, reason: "prediction backfilled", activation };
  }
  const reason =
    input.prediction === undefined
      ? "no prediction recorded"
      : "prediction not backfilled";
  if (activation === "enforce") {
    return { allowed: false, warned: false, reason, activation };
  }
  appendPredictionGateLog({
    gateHome: input.gateHome ?? path.join(os.homedir(), ".git-hooks"),
    subjectId: input.subjectId,
    reason,
    activation,
  });
  return { allowed: true, warned: true, reason, activation };
}
