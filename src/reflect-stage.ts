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
    const terminal = this.history
      .getAll()
      .filter(r => TERMINAL_STATUSES.includes(r.finalStatus))
      .sort((a, b) => b.recordedAt - a.recordedAt)
      .slice(0, this.maxDrafts);
    this.buffer = terminal.map(r => this.draftFromRecord(r));
    return this.buffer;
  }

  /** 取走即清（本周期一次性消费）；buffer 为空时返回 [] */
  takeBuffer(): ReflectDraft[] {
    const drafts = this.buffer;
    this.buffer = [];
    return drafts;
  }

  private draftFromRecord(record: HistoryRecord): ReflectDraft {
    const effect = record.effect ?? this.effects.getHistory(record.proposalId)[0] ?? null;
    const regressed = effect?.effect === "regressed";
    const failed = record.finalStatus === "rejected" || regressed;

    if (!failed) {
      return {
        kind: "success-distill",
        content: this.successContent(record, effect),
        relatedProposalIds: [record.proposalId],
      };
    }
    return {
      kind: "failure-diagnosis",
      content: this.failureContent(record, effect, regressed),
      relatedProposalIds: [record.proposalId],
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
