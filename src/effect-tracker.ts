/**
 * claw-rsi v5.2.0 — EffectTracker
 * Tracks before/after metrics for applied proposals.
 */

import * as fs from "fs";
import * as path from "path";

/**
 * Precision 面声明 + 窗口观测（v5.6.0 二维化的第二维）。
 * 触碰面/风险/测试来自提案的 regressionDeclaration（recordAfter 第三参写入）。
 */
export interface PrecisionFace {
  /** 触碰面（受改动影响的模块/行为/接口清单，来自 regressionDeclaration） */
  touchedBehaviors: string[];
  /** 回归风险自声明（与 riskLevel 同源） */
  regressionRisk: "low" | "medium" | "high";
  /** 是否伴随回归测试 */
  regressionTested: boolean;
  /** 滞后观测：改动应用后 regressionWindowDays 内触发相关回归（窗口回扫写入） */
  regressedWithinWindow?: boolean;
}

/** 窗口回扫命中审计字段（v5.6.0，Friday 裁决 #3 附条件）：记录命中维度与 delta，误报可审计 */
export interface WindowScan {
  dimension: string;
  delta: number;
}

export interface EffectRecord {
  proposalId: string;
  beforeMetrics: Record<string, number>;
  afterMetrics: Record<string, number>;
  appliedAt: number;
  measuredAt: number;
  effect: "improved" | "regressed" | "neutral";
  delta: Record<string, number>;
  /** v5.6.0：声明维度（recordAfter 第三参写入）；缺省（存量数据）退化为单维判定 */
  precisionFace?: PrecisionFace;
  /** v5.6.0：窗口回扫命中详情（维度 + delta），吸收态下只写一次 */
  windowScan?: WindowScan;
  /**
   * v6.6.0 (additive) — measurement provenance self-disclosure (design §5.4).
   * Absent for legacy/production records; `sandbox-measured:<runId> worktree <sha>,
   * not merged` for sandbox measurements. Read paths never fabricate it.
   */
  provenance?: string;
}

export interface EffectSummary {
  total: number;
  improved: number;
  regressed: number;
  neutral: number;
  /** v5.6.0：precisionRegressed 计数 = regressedWithinWindow === true 的记录数 */
  precisionRegressed: number;
}

const EFFECT_THRESHOLD = 0.05; // 5%

const DAY_MS = 24 * 60 * 60 * 1000;

export class EffectTracker {
  private history: EffectRecord[] = [];
  private storagePath: string;
  private regressionWindowMs: number;

  constructor(storagePath?: string, regressionWindowDays: number = 7) {
    this.storagePath = storagePath ?? path.join(process.cwd(), ".devclaw", "rsi-effects.json");
    this.regressionWindowMs = regressionWindowDays * DAY_MS;
    this.load();
  }

  recordBefore(proposalId: string, metrics: Record<string, number>): void {
    // Store in-memory; will be completed when recordAfter is called
  }

  recordAfter(
    proposalId: string,
    metrics: Record<string, number>,
    precisionFace?: PrecisionFace,
  ): EffectRecord {
    const beforeEntry = this.history.find(r => r.proposalId === proposalId);
    const beforeMetrics = beforeEntry?.beforeMetrics ?? {};

    const delta: Record<string, number> = {};
    for (const key of Object.keys(metrics)) {
      const before = beforeMetrics[key] ?? metrics[key];
      delta[key] = metrics[key] - before;
    }

    // 阶段 1 — 即时判定（Recall 面 + Precision 即时门控）
    const recallEffect = this.classify(delta, beforeMetrics);
    let effect: EffectRecord["effect"] = recallEffect;
    if (effect === "improved" && precisionFace) {
      // 防不住回归的改善不记 improvement：high-risk 声明未伴随回归测试 → 降 neutral
      if (precisionFace.regressionRisk === "high" && !precisionFace.regressionTested) {
        effect = "neutral";
      }
    }

    const record: EffectRecord = {
      proposalId,
      beforeMetrics,
      afterMetrics: { ...metrics },
      appliedAt: Date.now(),
      measuredAt: Date.now(),
      effect,
      delta,
      precisionFace: precisionFace ? { ...precisionFace } : undefined,
    };

    // Replace pending entry if exists (measuredAt === 0 means pending)
    const idx = this.history.findIndex(r => r.proposalId === proposalId && r.measuredAt === 0);
    if (idx >= 0) {
      this.history[idx] = record;
    } else {
      this.history.push(record);
    }

    // 阶段 2 — 窗口回扫（滞后判定）：本次快照对比窗口内既有记录的 before，反向恶化 → 吸收态
    // 排除本次写入记录自身——其即时判定已覆盖本快照（矩阵「滞后观测」对象 = 更早完成记录）
    this.scanWindowForRegression(metrics, proposalId);
    this.persist();
    return record;
  }

  /** Store pending record before proposal is applied */
  storePending(proposalId: string, metrics: Record<string, number>): void {
    // Remove any previous entry for this proposal
    this.history = this.history.filter(r => r.proposalId !== proposalId);
    this.history.push({
      proposalId,
      beforeMetrics: { ...metrics },
      afterMetrics: {},
      appliedAt: Date.now(),
      measuredAt: 0,
      effect: "neutral",
      delta: {},
    });
  }

  getHistory(proposalId?: string): EffectRecord[] {
    if (proposalId) {
      return this.history.filter(r => r.proposalId === proposalId && r.measuredAt > 0);
    }
    return this.history.filter(r => r.measuredAt > 0);
  }

  getSummary(): EffectSummary {
    const completed = this.getHistory();
    return {
      total: completed.length,
      improved: completed.filter(r => r.effect === "improved").length,
      regressed: completed.filter(r => r.effect === "regressed").length,
      neutral: completed.filter(r => r.effect === "neutral").length,
      precisionRegressed: completed.filter(r => r.precisionFace?.regressedWithinWindow === true).length,
    };
  }

  /**
   * 窗口回扫（滞后判定，recordAfter 内触发）：对窗口内已完成记录 P，用当前全空间快照
   * 对比 P.beforeMetrics，任一维度反向恶化超阈值即标窗口回归（吸收态，只增不减）。
   * 维度对应：touchedBehaviors 无行为级遥测可映射（v5.6.0 不引入），保守取全部数值维度
   * ——「改进维度被无关波动触发」的误报为已知限制（Friday 裁决 #3 附条件 b）。
   * 守卫：completed（measuredAt > 0）、窗口内、未标吸收态、有 before 快照。
   */
  private scanWindowForRegression(
    currentMetrics: Record<string, number>,
    excludeProposalId?: string,
  ): void {
    const now = Date.now();
    for (const record of this.history) {
      if (record.proposalId === excludeProposalId) continue; // 本次写入记录由即时判定负责
      if (record.measuredAt === 0) continue;
      if (record.appliedAt + this.regressionWindowMs < now) continue;
      if (record.precisionFace?.regressedWithinWindow === true) continue;
      if (Object.keys(record.beforeMetrics).length === 0) continue;

      const hit = this.findRegressionDim(record.beforeMetrics, currentMetrics);
      if (hit === null) continue;

      // 吸收态覆写：regressed 不回退；windowScan 留审计痕（命中维度 + delta）
      record.precisionFace = record.precisionFace ?? {
        touchedBehaviors: [],
        regressionRisk: "low",
        regressionTested: false,
      };
      record.precisionFace.regressedWithinWindow = true;
      record.effect = "regressed";
      record.windowScan = hit;
    }
  }

  /** 相对 before 反向恶化 > EFFECT_THRESHOLD 的第一个维度（保守全维度扫描） */
  private findRegressionDim(
    before: Record<string, number>,
    current: Record<string, number>,
  ): WindowScan | null {
    for (const [key, beforeValue] of Object.entries(before)) {
      if (!(key in current)) continue;
      const change = current[key] - beforeValue;
      const base = Math.abs(beforeValue) || 1;
      if (change / base < -EFFECT_THRESHOLD) {
        return { dimension: key, delta: change };
      }
    }
    return null;
  }

  persist(): void {
    const dir = path.dirname(this.storagePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.storagePath, JSON.stringify(this.history, null, 2), "utf-8");
  }

  load(): void {
    try {
      if (fs.existsSync(this.storagePath)) {
        const data = fs.readFileSync(this.storagePath, "utf-8");
        this.history = JSON.parse(data);
      }
    } catch {
      this.history = [];
    }
  }

  private classify(delta: Record<string, number>, beforeMetrics: Record<string, number>): EffectRecord["effect"] {
    const entries = Object.entries(delta);
    if (entries.length === 0) return "neutral";
    for (const [key, change] of entries) {
      const base = Math.abs(beforeMetrics[key] ?? 1) || 1;
      const pct = change / base;
      if (pct > EFFECT_THRESHOLD) return "improved";
      if (pct < -EFFECT_THRESHOLD) return "regressed";
    }
    return "neutral";
  }
}
