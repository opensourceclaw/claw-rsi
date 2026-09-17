/**
 * claw-rsi v5.6.0 — ReflectStage（T4 substage reflect）
 * 只读蒸馏「上一周期沉淀」→ 内存草稿（本 runCycle 生命周期有效），零写入零落盘。
 * 失败诊断草稿是 T3 错误模式卡 extraSignals 的输入（设计 §5.2 D2：reflect 不直接出卡，
 * 单一出口在 analyze 汇总）；成功蒸馏供后续消费——本版无自动生成提案（与 constitution
 * 「进化建议不自动生效」语义对齐，§6.3）。
 */

import type { HistoryStore, HistoryRecord } from "./history-store.js";
import type { EffectTracker, EffectRecord } from "./effect-tracker.js";

export type ReflectDraft =
  | { kind: "success-distill"; content: string; relatedProposalIds?: string[] }
  | { kind: "failure-diagnosis"; content: string; relatedProposalIds?: string[] };

/**
 * v6.0.0-beta.3 — structured branch-fact form of a reflection product (design
 * §4.2, APPROVED). FACTS ONLY: it carries result fields and links, NEVER
 * decision-point annotations — the five strategy values are unobservable in
 * the v5.3.0 schema and "annotating" them would be fabricating data (same
 * discipline as the beta.1 empty derivation-rule set).
 */
export interface ReflectRecord {
  kind: "success-distill" | "failure-diagnosis";
  /** Primary link to the source history record (relatedProposalIds[0] semantics). */
  proposalId: string;
  finalStatus: "applied" | "rejected";
  /** Outcome verdict; null when no effect data exists — never estimated (不造数). */
  effectVerdict: "improved" | "regressed" | "neutral" | null;
  /** Effect deltas sorted by dimension (deterministic); empty when no effect data. */
  delta: Array<{ dimension: string; value: number }>;
  /** Whether a v5.6.0 precision face exists (existence only — content not copied). */
  precisionFacePresent: boolean;
  recordedAt: number;
}

/**
 * v6.0.0-beta.3 — PRE-REGISTERED A/B admissibility criteria (design §3,
 * review C-2). Machine-readable ON PURPOSE: a reflection-form A/B conclusion
 * may only be reported as effective when ALL three preconditions hold; as of
 * beta.3 the evaluator input face does not carry reflection form (design §2
 * structural proof), so no valid A/B conclusion exists today. Anyone seeing an
 * "A/B conclusion" elsewhere must check this registration first — if the
 * preconditions were never met, the claim is invalid by construction.
 */
export const AB_PREREGISTRATION = {
  subject: "reflection-form",
  preregisteredAt: "2026-09-17",
  source: "docs/design/v6.0.0-beta.3-reflection-rework-design.md §3",
  /** All three must hold before an effectiveness claim may be reported. */
  preconditions: [
    {
      id: "replayability-input-face",
      requirement:
        "reflection-form-relevant inputs must have entered the replay evaluator's input face (decision-context recording); NOT met as of beta.3 (structural proof in design §2)",
    },
    {
      id: "comparable-difference",
      requirement:
        "a V difference on the same history and candidate set must meet a threshold registered at that time — never retro-fitted after seeing results",
    },
    {
      id: "sample-size",
      requirement:
        "terminal-history sample must reach the minimum size registered with the statistical frame at that time; 3 records as of beta.3 is insufficient",
    },
  ],
  /** If any precondition fails → the only admissible verdicts are "not determinable" / "insufficient sample". */
  verdicts: ["not determinable", "insufficient sample", "no significant difference", "effective"],
  wordingDiscipline: [
    "never imply effectiveness with directional wording (e.g. \"trending positive\", \"directionally consistent\") unless all preconditions hold",
    "\"not determinable\" and \"no significant difference\" are legitimate expected outcomes",
  ],
} as const;

export interface ReflectStageOptions {
  /** 只读查询（distill 不触发任何写路径） */
  history: HistoryStore;
  /** 只读查询：history record 缺 effect 时的补充源（getHistory，防存量旧记录丢效果面） */
  effects: EffectTracker;
  /** 每周期最多蒸馏草稿数（按最近沉淀优先截断）。@default 3 */
  maxDrafts?: number;
}

/** 蒸馏对象 = 终态记录（applied/rejected）——reflect 时当轮提案尚未 verify，产出是周期 N-1 的沉淀 */
const TERMINAL_STATUSES: ReadonlyArray<string> = ["applied", "rejected"];

export class ReflectStage {
  private history: HistoryStore;
  private effects: EffectTracker;
  private maxDrafts: number;
  private buffer: ReflectDraft[] = [];

  constructor(opts: ReflectStageOptions) {
    this.history = opts.history;
    this.effects = opts.effects;
    this.maxDrafts = opts.maxDrafts ?? 3;
  }

  /**
   * 蒸馏最近沉淀（纯读 + 纯计算）：终态记录按 recordedAt 倒序取前 maxDrafts 条。
   * 口径说明：无跨周期游标/落盘（§6.3 不写 pipeline-state）——重复调用幂等产出同集合，
   * 表达「最近沉淀」而非精确单周期窗口；每条最多一张草稿。
   */
  distill(): ReflectDraft[] {
    this.buffer = this.terminalRecords().map(r => this.draftFromRecord(r));
    return this.buffer;
  }

  /**
   * v6.0.0-beta.3 — structured branch-fact form of the same distillation
   * (design §4.3): SAME-SOURCE iteration as distill() (same terminal filter,
   * same recordedAt-descending order, same maxDrafts truncation; same record →
   * same kind). Additive — does not replace or feed any existing consumer.
   * Pure read + pure computation; zero writes.
   */
  distillRecords(): ReflectRecord[] {
    return this.terminalRecords().map(r => this.recordFromHistory(r));
  }

  /** Single source for both output faces (C-1: they must never drift apart). */
  private terminalRecords(): HistoryRecord[] {
    return this.history
      .getAll()
      .filter(r => TERMINAL_STATUSES.includes(r.finalStatus))
      .sort((a, b) => b.recordedAt - a.recordedAt)
      .slice(0, this.maxDrafts);
  }

  /** 取走即清（本周期一次性消费）；buffer 为空时返回 [] */
  takeBuffer(): ReflectDraft[] {
    const drafts = this.buffer;
    this.buffer = [];
    return drafts;
  }

  private draftFromRecord(record: HistoryRecord): ReflectDraft {
    const effect = this.effectOf(record);
    const failed = this.isFailed(record, effect);

    if (!failed) {
      return {
        kind: "success-distill",
        content: this.successContent(record, effect),
        relatedProposalIds: [record.proposalId],
      };
    }
    return {
      kind: "failure-diagnosis",
      content: this.failureContent(record, effect, effect?.effect === "regressed"),
      relatedProposalIds: [record.proposalId],
    };
  }

  /** Effect lookup: record snapshot first, EffectTracker fallback (existing semantics). */
  private effectOf(record: HistoryRecord): EffectRecord | null {
    return record.effect ?? this.effects.getHistory(record.proposalId)[0] ?? null;
  }

  /** Failure classification shared by BOTH output faces (they must never drift, review C-1). */
  private isFailed(record: HistoryRecord, effect: EffectRecord | null): boolean {
    return record.finalStatus === "rejected" || effect?.effect === "regressed";
  }

  /** Structured branch-fact projection — facts only, no decision annotations (design §4.2). */
  private recordFromHistory(record: HistoryRecord): ReflectRecord {
    const effect = this.effectOf(record);
    return {
      kind: this.isFailed(record, effect) ? "failure-diagnosis" : "success-distill",
      proposalId: record.proposalId,
      finalStatus: record.finalStatus as "applied" | "rejected",
      effectVerdict: effect?.effect ?? null,
      delta: effect
        ? Object.entries(effect.delta)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
            .map(([dimension, value]) => ({ dimension, value }))
        : [],
      precisionFacePresent: effect?.precisionFace !== undefined,
      recordedAt: record.recordedAt,
    };
  }

  private successContent(record: HistoryRecord, effect: EffectRecord | null): string {
    const dims = effect
      ? Object.entries(effect.delta).filter(([, d]) => d > 0).map(([k, v]) => `${k}(+${v.toFixed(3)})`)
      : [];
    const touched = effect?.precisionFace?.touchedBehaviors ?? [];
    return [
      `applied: ${record.title}（${record.proposalId}）`,
      touched.length > 0 ? `触碰面：${touched.join("/")}` : null,
      dims.length > 0 ? `改进维度：${dims.join(", ")}` : effect ? "无显著变化（neutral）" : "无效果快照",
    ].filter(Boolean).join("；");
  }

  private failureContent(record: HistoryRecord, effect: EffectRecord | null, regressed: boolean): string {
    const face = effect?.precisionFace;
    const faceNote = face
      ? `precisionFace: risk=${face.regressionRisk} tested=${face.regressionTested}${face.regressedWithinWindow ? " regressedWithinWindow" : ""}`
      : "precisionFace 缺省";
    if (record.finalStatus === "rejected" && !regressed) {
      return `rejected: ${record.title}（${record.proposalId}）未通过验证；${faceNote}`;
    }
    const scan = effect?.windowScan
      ? `窗口回归 ${effect.windowScan.dimension} Δ=${effect.windowScan.delta.toFixed(3)}`
      : "effect=regressed";
    return `${record.title}（${record.proposalId}）${scan}；${faceNote}`;
  }
}
