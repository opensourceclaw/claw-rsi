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
  /** 新卡：结构化入卡（provenance.source 恒填 "rsi:analyze"） */
  store(draft: ErrorPatternCardDraft): void;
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

  store(draft: ErrorPatternCardDraft): void {
    if (this.disabled) return;
    this.mm.storeErrorPatternCard({
      errorSignature: draft.errorSignature,
      rootCauseCategory: draft.rootCauseCategory,
      resolution: draft.resolution,
      verification: draft.verification,
      // rsi 产卡来源恒定（裁决 #2 适配层职责）
      provenance: { source: "rsi:analyze" },
    });
  }
}

// 未来：BridgeSink（JSON-RPC 到 claw-mem bridge）——本版不实现，接口位保留（设计 §5.3）
