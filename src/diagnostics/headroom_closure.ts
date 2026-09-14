/**
 * claw-rsi v5.8.0 T2 — HCI-style headroom closure (design §4, APPROVED 2026-09-14).
 *
 * 归一化口径（不引 benchmark 数字，只引 HCI 归一化思想）：某 rootCauseCategory
 * 的封顶率 = ΣavoidedCount / ΣhitCount（0..1——不看绝对计数，看「该类错误被卡
 * 消化的比例」）。趋势四态（单点快照 + 静默近似，裁决 #3）：簇曲线完整形态由
 * 宿主周期快照积累（零新采集）。
 *
 * 诚实边界：无任何 hit → closureRate = null（insufficient，不猜）；旧 mem 版本
 * 无 lifecycle/字段缺席 → 不参与（§1.3 版本容错）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

/** 封顶阈值 / 静默判定天数（设计 §4.1，待校准）。 */
export const CAP_THRESHOLD = 0.8;
export const STALE_DAYS = 30;

/** 快照目录（workspace 相对路径；append-only 落盘）。 */
export const HEADROOM_SNAPSHOT_DIR = path.join(".devclaw", "rsi-headroom-snapshots");

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 单卡统计输入（装配自 mem 读面：error-pattern-sink `readCardStats`）。
 * 是冻结的 CardStatLike（T1）的构造超集——分类别聚合与静默判定还需要
 * rootCauseCategory / lastHitAt / inactive（设计 §4.1 规则所需）。
 */
export interface HeadroomCard {
  cardId: string;
  rootCauseCategory: string;
  hitCount: number;
  avoidedCount: number;
  inactive?: boolean;
  lastHitAt?: string;
  /** mem 契约 §6.3 lifecycle.pathAttribution（旧 mem 缺席 = 不参与）。 */
  pathAttribution?: string;
}

export interface CategoryHeadroom {
  category: string;
  cards: number;
  activeCards: number;
  hits: number;
  avoided: number;
  /** null = insufficient（该类无 hit 数据——绝不报 0 伪装）。 */
  closureRate: number | null;
  trend: "open" | "closing" | "capped" | "insufficient";
}

export interface HeadroomClosureReport {
  generatedAt: string;
  byCategory: CategoryHeadroom[];
  overall: CategoryHeadroom;
  dataIntegrity: { cardsTotal: number; cardsWithHits: number; cardsWithAttribution: number };
}

export interface HeadroomOptions {
  capThreshold?: number;
  staleDays?: number;
  /** 判定基准时刻（测试注入；缺省 now）。 */
  now?: Date | string | number;
}

function isStale(lastHitAt: string | undefined, nowMs: number, staleDays: number): boolean {
  if (lastHitAt === undefined) return true; // 无 lastHitAt 的卡视为静默
  const t = new Date(lastHitAt).getTime();
  if (!Number.isFinite(t)) return true; // 无法解析 ≈ 无有效时间戳 → 静默（不猜「近期」）
  return nowMs - t > staleDays * DAY_MS;
}

function summarize(
  category: string,
  cards: readonly HeadroomCard[],
  nowMs: number,
  cap: number,
  staleDays: number,
): CategoryHeadroom {
  const hits = cards.reduce((n, c) => n + c.hitCount, 0);
  const avoided = cards.reduce((n, c) => n + c.avoidedCount, 0);
  const closureRate = hits === 0 ? null : avoided / hits;
  let trend: CategoryHeadroom["trend"];
  if (closureRate === null) {
    trend = "insufficient";
  } else if (closureRate >= cap) {
    trend = cards.every((c) => isStale(c.lastHitAt, nowMs, staleDays)) ? "capped" : "closing";
  } else {
    trend = "open";
  }
  return {
    category,
    cards: cards.length,
    activeCards: cards.filter((c) => c.inactive !== true).length,
    hits,
    avoided,
    closureRate,
    trend,
  };
}

export function computeHeadroomClosure(
  cards: readonly HeadroomCard[],
  opts: HeadroomOptions = {},
): HeadroomClosureReport {
  const cap = opts.capThreshold ?? CAP_THRESHOLD;
  const staleDays = opts.staleDays ?? STALE_DAYS;
  const nowMs = new Date(opts.now ?? Date.now()).getTime();

  const groups = new Map<string, HeadroomCard[]>();
  for (const c of cards) {
    const list = groups.get(c.rootCauseCategory);
    if (list) list.push(c);
    else groups.set(c.rootCauseCategory, [c]);
  }
  const byCategory = [...groups.keys()].sort().map((cat) =>
    summarize(cat, groups.get(cat)!, nowMs, cap, staleDays),
  );

  return {
    generatedAt: new Date(nowMs).toISOString(),
    byCategory,
    overall: summarize("overall", cards, nowMs, cap, staleDays),
    dataIntegrity: {
      cardsTotal: cards.length,
      cardsWithHits: cards.filter((c) => c.hitCount >= 1).length,
      cardsWithAttribution: cards.filter(
        (c) => typeof c.pathAttribution === "string" && c.pathAttribution.trim().length > 0,
      ).length,
    },
  };
}

/** 快照落盘（append-only 目录；文件名取 generatedAt，冲突时追加序号）。返回写入路径。 */
export function saveHeadroomSnapshot(workspace: string, report: HeadroomClosureReport): string {
  const dir = path.join(workspace, HEADROOM_SNAPSHOT_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const base = `headroom-${report.generatedAt.replace(/[:.]/g, "-")}`;
  let file = path.join(dir, `${base}.json`);
  for (let i = 1; fs.existsSync(file); i++) {
    file = path.join(dir, `${base}-${i}.json`);
  }
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + "\n");
  return file;
}

/**
 * 从快照序列提取簇曲线（纯函数，零新采集；仅 byCategory 面——overall 是
 * 聚合视图，不混入分类别曲线）。顺序 = 快照顺序 × 类别序。
 */
export function extractClosureCurve(
  snapshots: readonly HeadroomClosureReport[],
): Array<{ at: string; category: string; closureRate: number | null }> {
  const curve: Array<{ at: string; category: string; closureRate: number | null }> = [];
  for (const snap of snapshots) {
    for (const cat of snap.byCategory) {
      curve.push({ at: snap.generatedAt, category: cat.category, closureRate: cat.closureRate });
    }
  }
  return curve;
}
