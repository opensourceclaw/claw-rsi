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
}

/** 默认实现：同进程直连 MemoryManager（getMemoryManager()——claw-mem 全局单例） */
export class MemoryManagerSink implements ErrorPatternSink {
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
