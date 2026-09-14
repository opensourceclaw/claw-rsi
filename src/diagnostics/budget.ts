/**
 * claw-rsi v5.8.0 T3 — acceptanceCost budget accounting (design §5, APPROVED
 * 2026-09-14).
 *
 * 成本口径分层（裁决 #4，不造数）：cycles / attempts 是 rsi 本域可测事实；
 * tokens / wallClockMs 是 LLM 层数据——宿主回写字段，缺失即字段缺席（rsi 不
 * 自估）。落 `.devclaw/rsi-acceptance-costs.jsonl`（一卡一记录，append-only，
 * 损坏行跳过）。
 *
 * 反伪装（§5.2）：成本升 × 封顶不动 → pendingReview（自动标记，人工/治理链审）。
 * 预算收敛是 v5.7.0 `convergeCheck` 的**并列新增**——paused / consecutiveIdleRounds
 * 沿用其语义（冻结面：convergeCheck 原样不动）。
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { convergeCheck } from "./discipline.js";

export const ACCEPTANCE_COST_RELPATH = path.join(".devclaw", "rsi-acceptance-costs.jsonl");

/** 反伪装阈值（设计 §5.2，待校准）。 */
export const BUDGET_WINDOW = 3;
export const COST_GROWTH_EPS = 0.1;
export const CLOSURE_STALL_EPS = 0.02;

// ── Cost records (append-only, damaged lines skipped) ────────────────────

export interface AcceptanceCost {
  cardId: string;
  /** rsi 可测：从分析到验收的循环轮数 / 尝试次数（本域事实）。 */
  cycles: number;
  attempts: number;
  /** 宿主可回写（LLM 层数据；rsi 不自估——缺失即字段缺席）。 */
  tokens?: number;
  wallClockMs?: number;
  recordedAt: string;
}

function costPath(workspace: string): string {
  return path.join(workspace, ACCEPTANCE_COST_RELPATH);
}

export function appendAcceptanceCost(workspace: string, cost: AcceptanceCost): string {
  const p = costPath(workspace);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.appendFileSync(p, JSON.stringify(cost) + "\n");
  return p;
}

function isCostRecord(v: unknown): v is AcceptanceCost {
  if (!v || typeof v !== "object") return false;
  const c = v as Record<string, unknown>;
  if (typeof c.cardId !== "string" || c.cardId.length === 0) return false;
  if (typeof c.cycles !== "number" || typeof c.attempts !== "number") return false;
  if (typeof c.recordedAt !== "string") return false;
  return true;
}

export function loadAcceptanceCosts(workspace: string): AcceptanceCost[] {
  let raw: string;
  try {
    raw = fs.readFileSync(costPath(workspace), "utf8");
  } catch {
    return [];
  }
  const out: AcceptanceCost[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isCostRecord(parsed)) out.push(parsed);
    } catch {
      // damaged line: skip — append-only, reads never throw
    }
  }
  return out;
}

// ── Budget-aware convergence (convergeCheck reuse + anti-disguise scan) ──

export interface BudgetRound {
  /** true = the round produced ≥1 effective output（convergeCheck 语义）。 */
  effective: boolean;
  /** 该轮各类别累计成本（rsi 可测面）。 */
  costByCategory?: Record<string, number>;
  /** 该轮各类别封顶率（headroom report 面；null = insufficient）。 */
  closureByCategory?: Record<string, number | null>;
}

export interface BudgetOptions {
  windowSize?: number;
  costGrowthEps?: number;
  closureStallEps?: number;
}

/**
 * 成本升 × 封顶不动 → 该 category 入 pendingReview。判定规则（§5.2）：
 * 近 windowSize 轮成本严格递增（或增幅 > costGrowthEps）且同窗 closureRate
 * 变化 < closureStallEps。**任一窗内数据缺失（无 cost / closureRate null /
 * 类别缺席）→ 该类不标记**（宁可漏报不误报——数据不足不猜）。
 */
export function budgetedConvergence(
  history: readonly BudgetRound[],
  opts: BudgetOptions = {},
): { paused: boolean; consecutiveIdleRounds: number; pendingReview: string[] } {
  const windowSize = opts.windowSize ?? BUDGET_WINDOW;
  const costGrowthEps = opts.costGrowthEps ?? COST_GROWTH_EPS;
  const closureStallEps = opts.closureStallEps ?? CLOSURE_STALL_EPS;

  const conv = convergeCheck(history.map((r) => ({ effective: r.effective })));

  const window = history.slice(-windowSize);
  const pendingReview: string[] = [];
  if (window.length >= 2) {
    const categories = new Set<string>();
    for (const round of window) {
      for (const cat of Object.keys(round.costByCategory ?? {})) categories.add(cat);
    }
    for (const cat of [...categories].sort()) {
      const costs: number[] = [];
      const closures: number[] = [];
      let complete = true;
      for (const round of window) {
        const cost = round.costByCategory?.[cat];
        const closure = round.closureByCategory?.[cat];
        if (
          typeof cost !== "number" ||
          !Number.isFinite(cost) ||
          typeof closure !== "number" ||
          !Number.isFinite(closure)
        ) {
          complete = false;
          break;
        }
        costs.push(cost);
        closures.push(closure);
      }
      if (!complete) continue;

      const strictlyIncreasing = costs.every((c, i) => i === 0 || c > costs[i - 1]);
      const growth = costs[0] > 0 ? (costs[costs.length - 1] - costs[0]) / costs[0] : null;
      const costRising = strictlyIncreasing || (growth !== null && growth > costGrowthEps);
      const closureStalled = Math.abs(closures[closures.length - 1] - closures[0]) < closureStallEps;
      if (costRising && closureStalled) pendingReview.push(cat);
    }
  }

  return {
    paused: conv.paused,
    consecutiveIdleRounds: conv.consecutiveIdleRounds,
    pendingReview,
  };
}
