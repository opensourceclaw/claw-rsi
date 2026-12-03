/**
 * claw-rsi v5.6.0 — ErrorPatternSink
 * 错误模式卡存储面抽象：默认直连 claw-mem MemoryManager（同进程——claw-rsi 无 JSON-RPC
 * 客户端，mem_collectors.ts 同款整合先例）；BridgeSink（JSON-RPC）仅留接口位（设计 §5.3，
 * Friday 裁决 #2：直连为事实，抽象层保证未来换面不动调用方）。
 */

import { getMemoryManager } from "claw-mem";
import type { ErrorPatternCardDraft, RootCauseCategoryLiteral } from "./analyzer.js";

/** 查重命中（claw-mem matchErrorPattern 返回卡已按相似度排序，此处取最小消费形状） */
export interface ErrorPatternMatch {
  cardId: string;
  symptom: string;
}

export interface ErrorPatternSink {
  /** 查重：按 symptom 相似度返回候选卡（topK 内，已排序） */
  match(symptomQuery: string, topK?: number): ErrorPatternMatch[];
  /** 命中：记录 edit-on-recur 命中（不建新卡） */
  recordHit(cardId: string): void;
  /** 新卡：结构化入卡（provenance.source 恒填 "rsi:analyze"）。
   *  v5.8.0 additive 演进（设计 §3.4）：返回 { cardId } 供 T1 ledger 记录；
   *  禁用守卫 / 存储失败 → null。现有调用方忽略返回值零破坏。 */
  store(draft: ErrorPatternCardDraft): { cardId: string } | null;
}

// ── v6.13.0 (Mem-RSI 2.4) — SIM 预测/回填三元组写回面 ──
// 与 ErrorPatternSink 分开演进：旧 fake sink 不必实现；MemoryManagerSink 两面全实现。
// 委托 claw-mem v7.11+ 的 recordCardAttempt / backfillCardAttempt / getCardAttemptStats，
// claw-rsi 不复制任何卡账本存储逻辑（v8-plan §4 边界）。

export interface AttemptRecordOutcome {
  ok: boolean;
  cardId?: string;
  runId?: string;
  /** 该卡累计 attempts（mem 回传）。 */
  attempts?: number;
  reason?: string;
}

export interface AttemptBackfillOutcome {
  ok: boolean;
  cardId?: string;
  runId?: string;
  fixed?: number;
  missed?: number;
  reason?: string;
}

export interface AttemptStatsOutcome {
  ok: boolean;
  cardId?: string;
  attempts?: number;
  backfilled?: number;
  predicted?: number;
  fixed?: number;
  missed?: number;
  /** 零分母 → null（mem 契约：不造假）。 */
  fixedRate?: number | null;
  reason?: string;
}

export interface AttemptSink {
  /** 采纳前登记预测（duplicate runId 由 mem 拒绝）。 */
  recordAttempt(
    cardId: string,
    opts: { runId: string; predictedIssueIds: string[]; at?: string },
  ): AttemptRecordOutcome;
  /** 事后回填 fixed/missed（partition 由 mem 校验）。 */
  backfillAttempt(
    cardId: string,
    runId: string,
    opts: { fixedIds: string[]; missedIds: string[]; at?: string },
  ): AttemptBackfillOutcome;
  /** 仅统计 backfilled=true 的尝试。 */
  getAttemptStats(cardId: string): AttemptStatsOutcome;
}

/** 与 claw-mem MemoryManager 同构的最小面（构造注入用，避免依赖其未导出的方法类型） */
export interface CardStoreLike {
  matchErrorPattern(symptomQuery: string, topK?: number): Array<{
    cardId: string;
    errorSignature: { symptom: string };
  }>;
  recordErrorPatternHit(cardId: string, opts?: { avoided: boolean }): unknown;
  storeErrorPatternCard(input: {
    errorSignature: { trigger: string; symptom: string };
    rootCauseCategory: RootCauseCategoryLiteral;
    resolution: string;
    verification?: string;
    provenance: { source: string; author?: string };
  }): unknown;
  /** v5.8.0 读面（mem v7.7.0+；旧版本 mem 缺此方法 → readCardStats 返回 []，不炸）。
   *  cardType 为 mem v7.8.0 additive——旧 mem 忽略多余参数。 */
  queryErrorPatternCards?(filter?: {
    category?: string;
    includeInactive?: boolean;
    limit?: number;
    cardType?: string;
  }): unknown;
  // ── v6.13.0 (Mem-RSI 2.4) — SIM 预测/回填三元组（mem v7.11.0+，additive）。
  // 旧 mem 缺方法 → 调用面返回 { ok:false, reason:"unsupported" }，不炸。
  recordCardAttempt?(
    cardId: string,
    opts: { runId: string; predictedIssueIds: string[]; at?: string },
  ): unknown;
  backfillCardAttempt?(
    cardId: string,
    runId: string,
    opts: { fixedIds: string[]; missedIds: string[]; at?: string },
  ): unknown;
  getCardAttemptStats?(cardId: string): unknown;
}

const DISABLED_REASON = "sink disabled (default-connect under NODE_ENV=test)";
const UNSUPPORTED_REASON = "claw-mem does not expose card attempts (pre-v7.11)";

/** 默认实现：同进程直连 MemoryManager（getMemoryManager()——claw-mem 全局单例） */
export class MemoryManagerSink implements ErrorPatternSink, AttemptSink {
  private mm: CardStoreLike;
  /** 默认直连 + NODE_ENV=test → 禁用真实写入（vitest 全 suite 大量真实 runCycle 集成测试，
   *  默认 observer 0 值即触发 critical findings；未守卫曾把 6 张垃圾卡写入共享 workspace） */
  private disabled: boolean;

  constructor(manager?: CardStoreLike) {
    // 测试经构造注入同构 mock（委托测试不受守卫影响）；缺省直连真实 MemoryManager
    this.mm = manager ?? (getMemoryManager() as unknown as CardStoreLike);
    this.disabled = manager === undefined && process.env.NODE_ENV === "test";
  }

  match(symptomQuery: string, topK: number = 3): ErrorPatternMatch[] {
    if (this.disabled) return [];
    return this.mm.matchErrorPattern(symptomQuery, topK).map(c => ({
      cardId: c.cardId,
      symptom: c.errorSignature.symptom,
    }));
  }

  recordHit(cardId: string): void {
    if (this.disabled) return;
    this.mm.recordErrorPatternHit(cardId, { avoided: false });
  }

  store(draft: ErrorPatternCardDraft): { cardId: string } | null {
    if (this.disabled) return null;
    const result = this.mm.storeErrorPatternCard({
      errorSignature: draft.errorSignature,
      rootCauseCategory: draft.rootCauseCategory,
      resolution: draft.resolution,
      verification: draft.verification,
      // rsi 产卡来源恒定（裁决 #2 适配层职责）
      provenance: { source: "rsi:analyze" },
    });
    // mem 返回 { ok: true, cardId, version, edited }（实测 memory_manager.ts）——防御式提取
    const r = result as { ok?: unknown; cardId?: unknown } | null | undefined;
    if (r && r.ok === true && typeof r.cardId === "string" && r.cardId.length > 0) {
      return { cardId: r.cardId };
    }
    return null;
  }

  // ── v6.13.0 (Mem-RSI 2.4) — SIM 三元组委托（claw-mem v7.11+ 是唯一存储方）──

  recordAttempt(
    cardId: string,
    opts: { runId: string; predictedIssueIds: string[]; at?: string },
  ): AttemptRecordOutcome {
    if (this.disabled) return { ok: false, reason: DISABLED_REASON };
    const fn = this.mm.recordCardAttempt;
    if (typeof fn !== "function") return { ok: false, reason: UNSUPPORTED_REASON };
    let raw: unknown;
    try {
      raw = fn.call(this.mm, cardId, opts);
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : String(err) };
    }
    const r = raw as { ok?: unknown; cardId?: unknown; runId?: unknown; attempts?: unknown; reason?: unknown } | null | undefined;
    if (r && r.ok === true) {
      return {
        ok: true,
        ...(typeof r.cardId === "string" ? { cardId: r.cardId } : {}),
        ...(typeof r.runId === "string" ? { runId: r.runId } : {}),
        ...(typeof r.attempts === "number" ? { attempts: r.attempts } : {}),
      };
    }
    return { ok: false, reason: typeof r?.reason === "string" ? r.reason : "claw-mem rejected attempt" };
  }

  backfillAttempt(
    cardId: string,
    runId: string,
    opts: { fixedIds: string[]; missedIds: string[]; at?: string },
  ): AttemptBackfillOutcome {
    if (this.disabled) return { ok: false, reason: DISABLED_REASON };
    const fn = this.mm.backfillCardAttempt;
    if (typeof fn !== "function") return { ok: false, reason: UNSUPPORTED_REASON };
    let raw: unknown;
    try {
      raw = fn.call(this.mm, cardId, runId, opts);
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : String(err) };
    }
    const r = raw as { ok?: unknown; cardId?: unknown; runId?: unknown; fixed?: unknown; missed?: unknown; reason?: unknown } | null | undefined;
    if (r && r.ok === true) {
      return {
        ok: true,
        ...(typeof r.cardId === "string" ? { cardId: r.cardId } : {}),
        ...(typeof r.runId === "string" ? { runId: r.runId } : {}),
        ...(typeof r.fixed === "number" ? { fixed: r.fixed } : {}),
        ...(typeof r.missed === "number" ? { missed: r.missed } : {}),
      };
    }
    return { ok: false, reason: typeof r?.reason === "string" ? r.reason : "claw-mem rejected backfill" };
  }

  getAttemptStats(cardId: string): AttemptStatsOutcome {
    if (this.disabled) return { ok: false, reason: DISABLED_REASON };
    const fn = this.mm.getCardAttemptStats;
    if (typeof fn !== "function") return { ok: false, reason: UNSUPPORTED_REASON };
    let raw: unknown;
    try {
      raw = fn.call(this.mm, cardId);
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : String(err) };
    }
    const r = raw as {
      ok?: unknown; attempts?: unknown; backfilled?: unknown; predicted?: unknown;
      fixed?: unknown; missed?: unknown; fixedRate?: unknown; reason?: unknown;
    } | null | undefined;
    if (r && r.ok === true) {
      return {
        ok: true,
        cardId,
        ...(typeof r.attempts === "number" ? { attempts: r.attempts } : {}),
        ...(typeof r.backfilled === "number" ? { backfilled: r.backfilled } : {}),
        ...(typeof r.predicted === "number" ? { predicted: r.predicted } : {}),
        ...(typeof r.fixed === "number" ? { fixed: r.fixed } : {}),
        ...(typeof r.missed === "number" ? { missed: r.missed } : {}),
        ...(r.fixedRate === null || typeof r.fixedRate === "number" ? { fixedRate: r.fixedRate } : {}),
      };
    }
    return { ok: false, reason: typeof r?.reason === "string" ? r.reason : "claw-mem rejected attempt stats" };
  }
}

// ── v5.8.0 — stats read face（T1 KPI / T2 headroom 装配，设计 §1.2 T2 需查询）──

/** 由 mem 卡读取面装配的最小统计形状（CardStatLike / headroom 输入的构造超集）。 */
export interface CardStatRead {
  cardId: string;
  rootCauseCategory: string;
  hitCount: number;
  avoidedCount: number;
  inactive?: boolean;
  lastHitAt?: string;
  /** mem 契约 §6.3 lifecycle.pathAttribution（旧 mem 缺席 → undefined，不猜）。 */
  pathAttribution?: string;
}

/** mem queryErrorPatternCards 缺省 limit=20——聚合面需要全量卡，取足够大的上限。 */
const STATS_READ_LIMIT = 1000;

const asString = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim().length > 0 ? v : undefined;

const asCount = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? v : 0;

/**
 * 读取 mem 卡统计（防御式：旧 mem 无读面 / 调用抛错 → []；字段缺席 → 默认值，
 * 绝不虚构 lifecycle 数据）。成功卡（cardType = success-strategy）不计入错误
 * 侧统计（设计 §4.2 缺省 error-pattern 面）。
 */
export function readCardStats(manager?: unknown): CardStatRead[] {
  let mm: CardStoreLike;
  try {
    mm = (manager ?? getMemoryManager()) as CardStoreLike;
  } catch {
    return [];
  }
  const query = mm?.queryErrorPatternCards;
  if (typeof query !== "function") return [];
  let raw: unknown;
  try {
    raw = query.call(mm, { includeInactive: true, cardType: "error-pattern", limit: STATS_READ_LIMIT });
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const out: CardStatRead[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const card = item as {
      cardId?: unknown;
      rootCauseCategory?: unknown;
      effectiveness?: {
        hitCount?: unknown;
        avoidedCount?: unknown;
        inactive?: unknown;
        lastHitAt?: unknown;
        lifecycle?: { pathAttribution?: unknown };
      };
    };
    const cardId = asString(card.cardId);
    if (!cardId) continue;
    const eff = card.effectiveness ?? {};
    const lastHitAt = asString(eff.lastHitAt);
    const pathAttribution = asString(eff.lifecycle?.pathAttribution);
    out.push({
      cardId,
      rootCauseCategory: asString(card.rootCauseCategory) ?? "unknown",
      hitCount: asCount(eff.hitCount),
      avoidedCount: asCount(eff.avoidedCount),
      ...(typeof eff.inactive === "boolean" ? { inactive: eff.inactive } : {}),
      ...(lastHitAt !== undefined ? { lastHitAt } : {}),
      ...(pathAttribution !== undefined ? { pathAttribution } : {}),
    });
  }
  return out;
}

// 未来：BridgeSink（JSON-RPC 到 claw-mem bridge）——本版不实现，接口位保留（设计 §5.3）
