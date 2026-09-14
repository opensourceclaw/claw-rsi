/**
 * claw-rsi v5.8.0 T1 — first-divergence KPI (design §3, APPROVED 2026-09-14).
 *
 * Records which production path produced each error-pattern card (append-only
 * ledger, `.devclaw/rsi-divergence-ledger.jsonl`) and aggregates the
 * "root-cause hit rate (card-effect proxy)": among divergence-path cards that
 * the host recalled (hitCount ≥ 1), the share marked avoided (avoidedCount ≥ 1).
 *
 * HONEST BOUNDARY (v5.7.0 §1.1 discipline): this is state-level
 * card-effectiveness proxy evidence, not token-level root-cause proof.
 *
 * 接线纪律（裁决 #1）：ledger 只记录——产卡 trigger / 卡选择零改动。v5.7.0
 * 分歧模块保持模块孤岛（`DIAG_MODE_ENABLED = false`，实测落点
 * trace_compare.ts:41——M2 更正）；`evaluateDiagnosisUpgrade` 只判 eligibility
 * 与理由，绝不翻转任何开关（裁决 #2：eligible ≠ enabled，翻转 = 宿主显式动作）。
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { rebuildTrace, findFirstDivergence } from "./trace_compare.js";
import type { RunTrace } from "./trace_compare.js";
import type { AutonomyAnnotation } from "./autonomy.js";

/** Ledger location relative to the workspace root (effect-tracker `.devclaw/` 惯例). */
export const DIVERGENCE_LEDGER_RELPATH = path.join(".devclaw", "rsi-divergence-ledger.jsonl");

/** Upgrade-gate thresholds（设计 §3.3，待校准）。 */
export const MIN_DIVERGENCE_SAMPLE = 10;
export const MIN_WRITEBACK_COVERAGE = 0.5;
export const MIN_ATTRIBUTION_COVERAGE = 0.5;

// ── Ledger (append-only, damaged lines skipped, reads never throw) ───────

export interface DivergenceLedgerEntry {
  /** 产出卡（mem 回传；§任务书 T1 sink 演进）。 */
  cardId: string;
  mode: "divergence" | "clustering";
  /** mode = "clustering" 缺席（诚实空）。 */
  divergence?: { divergedAt: string; kind: string; referenceRunId: string };
  /** ISO-8601 */
  recordedAt: string;
  /** v5.8.0 T4 — autonomy 标注位（只建字段，不强制填充）。 */
  autonomy?: AutonomyAnnotation;
}

function ledgerPath(workspace: string): string {
  return path.join(workspace, DIVERGENCE_LEDGER_RELPATH);
}

export function appendDivergenceLedger(workspace: string, entry: DivergenceLedgerEntry): string {
  const p = ledgerPath(workspace);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.appendFileSync(p, JSON.stringify(entry) + "\n");
  return p;
}

function isLedgerEntry(v: unknown): v is DivergenceLedgerEntry {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  if (typeof e.cardId !== "string" || e.cardId.length === 0) return false;
  if (e.mode !== "divergence" && e.mode !== "clustering") return false;
  if (typeof e.recordedAt !== "string") return false;
  if (e.divergence !== undefined && (typeof e.divergence !== "object" || e.divergence === null)) return false;
  return true;
}

export function loadDivergenceLedger(workspace: string): DivergenceLedgerEntry[] {
  let raw: string;
  try {
    raw = fs.readFileSync(ledgerPath(workspace), "utf8");
  } catch {
    return [];
  }
  const out: DivergenceLedgerEntry[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isLedgerEntry(parsed)) out.push(parsed);
    } catch {
      // damaged line: skip — append-only ledger, reads never throw
    }
  }
  return out;
}

// ── KPI aggregation ─────────────────────────────────────────────────────

export interface CardStatLike {
  cardId: string;
  hitCount: number;
  avoidedCount: number;
  /** mem 契约 §6.3 lifecycle.pathAttribution（旧 mem 版本缺席 = 不参与）。 */
  pathAttribution?: string;
}

export interface FirstDivergenceKpi {
  totalDivergenceCards: number;
  hitDivergenceCards: number;
  rootCauseHits: number;
  /** null = insufficient（分母 0）——绝不报 0 伪装「有数据但失败」。 */
  rootCauseHitRate: number | null;
  clusteringBaselineRate: number | null;
  verdict: "insufficient" | "below-baseline" | "at-or-above-baseline";
}

export function computeFirstDivergenceKpi(
  entries: readonly DivergenceLedgerEntry[],
  stats: readonly CardStatLike[],
): FirstDivergenceKpi {
  const byId = new Map(stats.map((s) => [s.cardId, s]));
  const side = (mode: "divergence" | "clustering") => {
    const cards = entries.filter((e) => e.mode === mode);
    const hitCards = cards
      .map((e) => byId.get(e.cardId))
      .filter((s): s is CardStatLike => s !== undefined && s.hitCount >= 1);
    const hits = hitCards.filter((s) => s.avoidedCount >= 1).length;
    return {
      cards: cards.length,
      hitCards: hitCards.length,
      hits,
      rate: hitCards.length === 0 ? null : hits / hitCards.length,
    };
  };
  const d = side("divergence");
  const c = side("clustering");
  // 单侧数字不构成证据：任一侧 null → insufficient（不猜）
  const verdict: FirstDivergenceKpi["verdict"] =
    d.rate === null || c.rate === null
      ? "insufficient"
      : d.rate >= c.rate
        ? "at-or-above-baseline"
        : "below-baseline";
  return {
    totalDivergenceCards: d.cards,
    hitDivergenceCards: d.hitCards,
    rootCauseHits: d.hits,
    rootCauseHitRate: d.rate,
    clusteringBaselineRate: c.rate,
    verdict,
  };
}

// ── Upgrade gate (eligibility only — never flips a switch) ───────────────

export interface UpgradeEvidence {
  /** Divergence-mode card population（与 KPI 计数同一集合；覆盖率分母）。 */
  divergenceCardIds: readonly string[];
  /** Per-card stats（mem 读面装配；缺卡 = 无回写，诚实计 0）。 */
  stats: readonly CardStatLike[];
}

export interface UpgradeOptions {
  minSample?: number;
  minWritebackCoverage?: number;
  minAttributionCoverage?: number;
}

/**
 * 全条件满足才 eligible：① 样本量 ② ≥ 聚类基线（任一侧 null → 不 eligible）
 * ③ 宿主回写活跃 ④ 归因通道连通。返回的 eligible 只是资格判定——启用仍是宿主
 * 显式动作（裁决 #2）。reasons 为空 ⇔ eligible。
 */
export function evaluateDiagnosisUpgrade(
  kpi: FirstDivergenceKpi,
  evidence: UpgradeEvidence,
  opts: UpgradeOptions = {},
): { eligible: boolean; reasons: string[] } {
  const minSample = opts.minSample ?? MIN_DIVERGENCE_SAMPLE;
  const minWriteback = opts.minWritebackCoverage ?? MIN_WRITEBACK_COVERAGE;
  const minAttribution = opts.minAttributionCoverage ?? MIN_ATTRIBUTION_COVERAGE;
  const reasons: string[] = [];

  if (kpi.totalDivergenceCards < minSample) {
    reasons.push(`divergence sample below threshold: ${kpi.totalDivergenceCards} < ${minSample}`);
  }
  if (kpi.rootCauseHitRate === null || kpi.clusteringBaselineRate === null) {
    reasons.push("root-cause hit rate or clustering baseline missing (null) — no comparison evidence");
  } else if (kpi.rootCauseHitRate < kpi.clusteringBaselineRate) {
    reasons.push(
      `root-cause hit rate below clustering baseline: ${kpi.rootCauseHitRate} < ${kpi.clusteringBaselineRate}`,
    );
  }

  const byId = new Map(evidence.stats.map((s) => [s.cardId, s]));
  const denom = evidence.divergenceCardIds.length;
  const cards = evidence.divergenceCardIds.map((id) => byId.get(id));
  const writeback =
    denom === 0 ? null : cards.filter((s) => s !== undefined && s.hitCount >= 1).length / denom;
  const attribution =
    denom === 0
      ? null
      : cards.filter(
          (s) => s !== undefined && typeof s.pathAttribution === "string" && s.pathAttribution.trim().length > 0,
        ).length / denom;
  if (writeback === null || writeback < minWriteback) {
    reasons.push(
      `host writeback coverage below threshold: ${writeback === null ? "no divergence cards" : writeback} < ${minWriteback}`,
    );
  }
  if (attribution === null || attribution < minAttribution) {
    reasons.push(
      `pathAttribution coverage below threshold: ${attribution === null ? "no divergence cards" : attribution} < ${minAttribution}`,
    );
  }

  return { eligible: reasons.length === 0, reasons };
}

// ── Production-time recording (接线：只记录，零行为改动) ──────────────────

export interface CardProductionContext {
  runId: string;
  /** Failed run 的 pipeline-state 面（subStageHistory 链；trace_compare rebuild 面）。 */
  pipelineState?: Record<string, unknown>;
  /** 合格（approved/passed）参照 run；不合格 → 无分歧锚点，回退 clustering。 */
  referenceRun?: RunTrace;
  reportPaths?: string[];
  now?: Date;
}

/**
 * 产卡时的 ledger 记录（设计 §3.4 接线）：提供 pipeline-state + 合格参照 run 时
 * 重建轨迹并定位首分歧 → mode = "divergence"（含锚点）；否则（含重建失败、
 * 同构无分歧、参照不合格）→ mode = "clustering"——绝不虚构分歧锚点。
 * 本函数不触碰产卡 trigger / 卡选择（DIAG_MODE_ENABLED 旁路开关原样）。
 */
export function recordCardProduction(
  workspace: string,
  cardId: string,
  context?: CardProductionContext,
): DivergenceLedgerEntry {
  const recordedAt = (context?.now ?? new Date()).toISOString();
  let entry: DivergenceLedgerEntry = { cardId, mode: "clustering", recordedAt };
  if (context?.pipelineState && context.referenceRun && context.referenceRun.outcome === "passed") {
    try {
      const failed = rebuildTrace(context.runId, "failed", {
        pipelineState: context.pipelineState,
        ...(context.reportPaths ? { reportPaths: context.reportPaths } : {}),
      });
      const div = failed ? findFirstDivergence(failed, context.referenceRun) : null;
      if (div && div.divergedAt) {
        entry = {
          cardId,
          mode: "divergence",
          divergence: {
            divergedAt: div.divergedAt,
            kind: div.kind,
            referenceRunId: context.referenceRun.runId,
          },
          recordedAt,
        };
      }
    } catch {
      // trace 比对仅为证据采集——失败回退 clustering（不阻断，不虚构）
    }
  }
  appendDivergenceLedger(workspace, entry);
  return entry;
}
