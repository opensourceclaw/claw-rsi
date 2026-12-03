/**
 * claw-rsi v6.13.0 — Mem-RSI SIM attempt ledger（claw-mem v7.11 三元组宿主面）。
 *
 * claw-mem 是卡账本的唯一存储方（recordCardAttempt / backfillCardAttempt /
 * getCardAttemptStats，见 error-pattern-sink.ts 的 AttemptSink）。本模块只做两件事：
 *
 *  1. 委托三元组到注入的 AttemptSink —— 不复制任何卡存储逻辑（v8-plan §4 边界）。
 *  2. 保存 claw-mem schema 装不下的证据，并执行 arXiv 2611.39847 的诚实回填门：
 *     - evaluationRounds（评测轮数）：backfilled=true 仅当 >= 2 轮且各轮 fixed/missed
 *       结论完全一致（反制①：评测反馈不稳定）；
 *     - baselineFlipRate（该轮未变系统的答案翻转率）：缺失/非法 → 不回填
 *       （反制③：修复不累积，增益必须高于噪声）；
 *     - regressedIds（未被针对的回归项）：claw-mem 的 backfill partition 要求
 *       fixed ∪ missed ⊆ predictedIssueIds，回归项不是预测项、无法写进 mem 的
 *       missedIds。因此本地 completed 记录的 `missedIds` 是「预测未修 ∪ 回归项」
 *       的并集（票面出口标准 §约束②"回归项出现在 missedIds"），`regressedIds`
 *       单独标注来源；写入 mem 的仍是严格预测 partition。需 claw-mem 增
 *       `regressedIds` 槽的提案列在回执/PR（反制②：编辑破坏未被针对题目）。
 *
 * 诚实回填纪律（与 mem 的 non-backfilled 排除语义同构）：
 *  - 门不过 → 不调用 backfill，mem 侧 attempt 保持 backfilled=false（不进统计）；
 *  - completed 记录不可变：同 (cardId, runId) 只能完成一次，重跑需新 runId；
 *  - 无 recorded 预测 → 拒绝完成（不造事后预测）。
 */

import * as fs from "node:fs";
import * as path from "node:path";

import type { AttemptSink } from "./error-pattern-sink.js";

export const CARD_ATTEMPTS_RELPATH = path.join(".devclaw", "rsi-card-attempts.jsonl");

/** 一轮评测的结论：预测项里哪些修好、哪些没修好。 */
export interface EvaluationRound {
  fixedIds: string[];
  missedIds: string[];
}

/**
 * 完成一次尝试所需的评测证据（宿主提供）：
 *  - rounds：每轮评测的 fixed/missed；>= 2 轮且各轮一致才允许回填；
 *  - baselineFlipRate：该轮**未变系统**的答案翻转率（噪声基线），缺失 → 不回填；
 *  - regressedIds：未被针对、但被本次编辑破坏的题目（仅入本地 ledger）。
 */
export interface AttemptEvaluation {
  rounds: EvaluationRound[];
  baselineFlipRate: number | null;
  regressedIds?: string[];
}

export interface RecordedAttemptRecord {
  type: "recorded";
  cardId: string;
  runId: string;
  predictedIssueIds: string[];
  at: number;
}

export interface CompletedAttemptRecord {
  type: "completed";
  cardId: string;
  runId: string;
  fixedIds: string[];
  missedIds: string[];
  regressedIds: string[];
  evaluationRounds: number;
  baselineFlipRate: number | null;
  /** 是否真正写入 claw-mem（门不过 / mem 拒绝 → false，attempt 保持非回填）。 */
  backfilled: boolean;
  reason?: string;
  at: number;
}

export type CardAttemptLedgerRecord = RecordedAttemptRecord | CompletedAttemptRecord;

export interface CompleteAttemptResult {
  backfilled: boolean;
  reason?: string;
  record: CompletedAttemptRecord;
}

export function cardAttemptsPath(workspace: string = process.cwd()): string {
  return path.join(workspace, CARD_ATTEMPTS_RELPATH);
}

// ---------------------------------------------------------------------------
// Normalization / IO helpers（沿用 prediction_ledger.ts 的纪律）
// ---------------------------------------------------------------------------

function normalizeIds(value: unknown, field: string, allowEmpty: boolean): string[] {
  if (!Array.isArray(value)) throw new RangeError(`${field} must be an array of issue ids`);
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

function requireNonEmpty(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RangeError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function attemptKey(cardId: string, runId: string): string {
  return `${cardId}\u0000${runId}`;
}

function canonicalPartition(round: EvaluationRound): string {
  return `${[...round.fixedIds].sort().join("\u0000")}|${[...round.missedIds].sort().join("\u0000")}`;
}

function readRecords(workspace: string): CardAttemptLedgerRecord[] {
  let raw: string;
  try {
    raw = fs.readFileSync(cardAttemptsPath(workspace), "utf-8");
  } catch {
    return [];
  }
  const records: CardAttemptLedgerRecord[] = [];
  for (const line of raw.split(/\r?\n/)) {
    if (line.trim().length === 0) continue;
    try {
      const parsed = JSON.parse(line) as CardAttemptLedgerRecord;
      if (parsed && typeof parsed === "object" && (parsed.type === "recorded" || parsed.type === "completed")) {
        records.push(parsed);
      }
    } catch {
      // tolerant: a corrupt line is skipped, never fatal
    }
  }
  return records;
}

function appendRecord(workspace: string, record: CardAttemptLedgerRecord): void {
  const file = cardAttemptsPath(workspace);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(record)}\n`, "utf-8");
}

interface MergedAttempt {
  recorded?: RecordedAttemptRecord;
  completed?: CompletedAttemptRecord;
}

function mergeRecords(records: readonly CardAttemptLedgerRecord[]): Map<string, MergedAttempt> {
  const out = new Map<string, MergedAttempt>();
  for (const record of records) {
    const key = attemptKey(record.cardId, record.runId);
    const entry = out.get(key) ?? {};
    if (record.type === "recorded") entry.recorded = record;
    else entry.completed = record;
    out.set(key, entry);
  }
  return out;
}

/** 读合并视图（tolerant；损坏行跳过）。 */
export function readCardAttemptLedger(workspace: string): Map<string, MergedAttempt> {
  return mergeRecords(readRecords(workspace));
}

// ---------------------------------------------------------------------------
// 2611.39847 — honest backfill gate
// ---------------------------------------------------------------------------

export interface HonestBackfillDecision {
  ok: boolean;
  reason: string;
}

/**
 * 反制①③的机械门：评测至少两轮且结论一致（反制①），且有可用的噪声基线
 * （反制③）。任何一项不满足 → 不回填，mem 侧 attempt 保持 non-backfilled
 * （claw-mem 契约：非回填不计入 effectiveness 统计）。
 */
export function honestBackfillGate(evaluation: AttemptEvaluation): HonestBackfillDecision {
  const rounds = evaluation.rounds;
  if (!Array.isArray(rounds) || rounds.length < 2) {
    return {
      ok: false,
      reason: `evaluationRounds<2 (got ${Array.isArray(rounds) ? rounds.length : 0}); single-round gains are noise per arXiv 2611.39847`,
    };
  }
  const canonical = rounds.map(canonicalPartition);
  if (!canonical.every((value) => value === canonical[0])) {
    return {
      ok: false,
      reason: "evaluation rounds disagree on fixed/missed (unstable feedback); refusing to archive noise as gain",
    };
  }
  const rate = evaluation.baselineFlipRate;
  if (rate === null || rate === undefined || typeof rate !== "number" || !Number.isFinite(rate) || rate < 0 || rate > 1) {
    return {
      ok: false,
      reason: "baselineFlipRate missing or outside [0,1]; no noise baseline means no honest backfill",
    };
  }
  return {
    ok: true,
    reason: ">=2 consistent evaluation rounds + measured noise baseline",
  };
}

// ---------------------------------------------------------------------------
// Host face — record / complete
// ---------------------------------------------------------------------------

/**
 * 采纳前登记预测：委托 claw-mem recordCardAttempt（duplicate runId 由 mem 拒绝，
 * 本地 ledger 也做 append-only 前置拦截），成功后追加本地 recorded 记录。
 */
export function recordCardAttempt(
  workspace: string,
  sink: AttemptSink,
  input: {
    cardId: string;
    runId: string;
    predictedIssueIds: string[];
    now?: number;
  },
): RecordedAttemptRecord {
  const cardId = requireNonEmpty(input.cardId, "cardId");
  const runId = requireNonEmpty(input.runId, "runId");
  const predictedIssueIds = normalizeIds(input.predictedIssueIds, "predictedIssueIds", false);
  const existing = readCardAttemptLedger(workspace).get(attemptKey(cardId, runId));
  if (existing?.recorded !== undefined) {
    throw new RangeError(`attempt already recorded for card ${cardId} runId ${runId} (append-only)`);
  }

  const at = input.now ?? Date.now();
  const outcome = sink.recordAttempt(cardId, {
    runId,
    predictedIssueIds,
    at: new Date(at).toISOString(),
  });
  if (!outcome.ok) {
    throw new RangeError(`claw-mem rejected card attempt: ${outcome.reason ?? "unknown reason"}`);
  }

  const record: RecordedAttemptRecord = { type: "recorded", cardId, runId, predictedIssueIds, at };
  appendRecord(workspace, record);
  return record;
}

/**
 * 评测后完成一次尝试：门通过 → 委托 claw-mem backfillCardAttempt；
 * 门不过（轮数不足 / 结论不一致 / 无噪声基线）→ 不调用 mem，attempt 保持
 * non-backfilled，本地记录原因。completed 不可变（二次完成被拒绝）。
 */
export function completeCardAttempt(
  workspace: string,
  sink: AttemptSink,
  input: {
    cardId: string;
    runId: string;
    evaluation: AttemptEvaluation;
    now?: number;
  },
): CompleteAttemptResult {
  const cardId = requireNonEmpty(input.cardId, "cardId");
  const runId = requireNonEmpty(input.runId, "runId");

  const evaluation = input.evaluation;
  if (evaluation === null || typeof evaluation !== "object" || !Array.isArray(evaluation.rounds)) {
    throw new RangeError("evaluation.rounds must be an array");
  }
  const rounds: EvaluationRound[] = evaluation.rounds.map((round, index) => {
    if (round === null || typeof round !== "object") {
      throw new RangeError(`evaluation.rounds[${index}] must be an object`);
    }
    return {
      fixedIds: normalizeIds(round.fixedIds, `rounds[${index}].fixedIds`, true),
      missedIds: normalizeIds(round.missedIds, `rounds[${index}].missedIds`, true),
    };
  });
  const regressedIds = normalizeIds(evaluation.regressedIds ?? [], "regressedIds", true);
  const normalized: AttemptEvaluation = {
    rounds,
    baselineFlipRate: evaluation.baselineFlipRate,
    regressedIds,
  };

  const existing = readCardAttemptLedger(workspace).get(attemptKey(cardId, runId));
  if (existing?.recorded === undefined) {
    throw new RangeError(`no attempt recorded for card ${cardId} runId ${runId} (no after-the-fact prediction)`);
  }
  if (existing.completed !== undefined) {
    throw new RangeError(`attempt already completed for card ${cardId} runId ${runId} (immutable)`);
  }

  const at = input.now ?? Date.now();
  const gate = honestBackfillGate(normalized);
  const first = rounds[0] ?? { fixedIds: [], missedIds: [] };

  // 票面 §约束②：回归项必须出现在 missedIds。本地账本记并集（预测未修 ∪ 回归项）
  // 并用 regressedIds 标注来源；写入 claw-mem 的仍是严格预测 partition（mem 会
  // 拒绝任何不属于 predictedIssueIds 的 id）。
  const ledgerMissed = [...first.missedIds];
  for (const id of regressedIds) {
    if (!ledgerMissed.includes(id) && !first.fixedIds.includes(id)) ledgerMissed.push(id);
  }

  const base: CompletedAttemptRecord = {
    type: "completed",
    cardId,
    runId,
    fixedIds: first.fixedIds,
    missedIds: ledgerMissed,
    regressedIds,
    evaluationRounds: rounds.length,
    baselineFlipRate: normalized.baselineFlipRate,
    backfilled: false,
    at,
  };

  if (!gate.ok) {
    const record: CompletedAttemptRecord = { ...base, reason: gate.reason };
    appendRecord(workspace, record);
    return { backfilled: false, reason: gate.reason, record };
  }

  const outcome = sink.backfillAttempt(cardId, runId, {
    fixedIds: first.fixedIds,
    missedIds: first.missedIds,
    at: new Date(at).toISOString(),
  });
  const record: CompletedAttemptRecord = outcome.ok
    ? { ...base, backfilled: true }
    : { ...base, reason: outcome.reason ?? "claw-mem rejected backfill" };
  appendRecord(workspace, record);
  return {
    backfilled: outcome.ok,
    ...(outcome.ok ? {} : { reason: record.reason }),
    record,
  };
}
