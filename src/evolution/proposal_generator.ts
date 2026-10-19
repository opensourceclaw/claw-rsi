/**
 * ProposalGenerator — Transforms improvement scores into EvoProposal[].
 *
 * Pure-logic module (no external deps). Accepts ImprovementReport +
 * AnalysisReport + optional HealthSnapshot and produces ranked EvoProposals.
 */

import type { ImprovementReport, ModuleScore } from "../cortex/improvement_scorer";
import type { AnalysisReport } from "../analyzer";
import type { HealthSnapshot } from "../observer";
import { EVO_TARGETS } from "./types.js";
import type { EvoProposal, EvoTarget, EvoAction, EvoRisk, ProposalDimension } from "./types.js";

// ---------------------------------------------------------------------------
// v6.2.0 E2 — annealing edit budget constants (design §4; conservative defaults,
// pending data backfill). Centralized surface; do not scatter these values.
// ---------------------------------------------------------------------------

export const EDIT_BUDGET_B_MAX = 3; // conservative default, pending data backfill
export const EDIT_BUDGET_B_MIN = 1; // conservative default, pending data backfill
export const EDIT_BUDGET_HORIZON = 20; // T: planned rounds. conservative default, pending data backfill
export const STAGNATION_WINDOW_W = 3; // alongside CONVERGENCE_WINDOW/BUDGET_WINDOW; conservative default, pending data backfill
export const STAGNATION_DELTA = 0.02; // progress noise band δ (same order as CLOSURE_STALL_EPS, distinct semantics); conservative default
export const EXPLORE_RESERVE = 0.2; // stagnation reserve fraction; conservative default, pending data backfill

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProposalBudgetConfig {
  /** Enable annealing budget + stagnation reserve (default false). */
  enabled?: boolean;
  /** Cosine start budget b_max (default EDIT_BUDGET_B_MAX). */
  bMax?: number;
  /** Cosine end budget b_min (default EDIT_BUDGET_B_MIN). */
  bMin?: number;
  /** Planned rounds T (default EDIT_BUDGET_HORIZON). */
  horizon?: number;
  /** Stagnation reserve fraction of b_t (default EXPLORE_RESERVE). */
  exploreReserve?: number;
}

export interface ProposalGeneratorConfig {
  /** Maximum proposals to generate (default 3). */
  maxN?: number;
  /** Factor applied to expected improvement (default 0.15). */
  improvementFactor?: number;
  /** Minimum improvement potential to trigger a proposal (default 0.05). */
  minPotential?: number;
  /** Per-module action preference. Keys are EvoTarget values. */
  actionMap?: Partial<Record<EvoTarget, EvoAction>>;
  /** v6.2.0 E2 — annealing edit budget (design §2.1/§2.2). */
  budget?: ProposalBudgetConfig;
  /**
   * probe-contrast P2 — nomination axes. When non-empty, every selected module
   * yields one proposal per axis (independent cards, each stamped with its
   * `dimension`, never merged). Absent/empty ⇒ legacy single-track behavior (no
   * `dimension` stamped, one proposal per module). The annealed `limit` still
   * governs how many MODULES are selected; axis expansion is orthogonal to it.
   */
  dimensions?: ProposalDimension[];
}

/**
 * v6.2.0 E2 — per-call generate context (design §2.1/§2.2). Kept out of the
 * constructor so the generator stays a pure function of its inputs; the caller
 * (`_evolve`) supplies the round index + history-derived stagnation inputs.
 */
export interface GenerateContext {
  /** Monotone round index (ruling R1). Budget is off when undefined. */
  roundIndex?: number;
  /** Per-record progress, most-recent-last (ruling R3). */
  recentProgress?: readonly number[];
  /** Targets already explored (from history) — stagnation reserve (correction A1). */
  exploredTargets?: readonly EvoTarget[];
}

// ---------------------------------------------------------------------------
// v6.2.0 E2 — pure budget/stagnation functions (design §2.1/§2.2)
// ---------------------------------------------------------------------------

/**
 * Cosine annealing edit budget b_t (design §2.1, ruling R2): monotone
 * non-increasing on [0, T], b_0 = b_max, b_T = b_min, held at b_min for t ≥ T.
 */
export function annealingBudget(
  t: number,
  bMax: number = EDIT_BUDGET_B_MAX,
  bMin: number = EDIT_BUDGET_B_MIN,
  horizon: number = EDIT_BUDGET_HORIZON,
): number {
  if (!(horizon > 0)) return bMin;
  const clamped = Math.min(Math.max(t, 0), horizon);
  return bMin + 0.5 * (bMax - bMin) * (1 + Math.cos((Math.PI * clamped) / horizon));
}

/**
 * Stagnation check (RRSI supplemental 4, design §2.2, ruling R3): true when the
 * last w progress values are all ≤ δ. Insufficient data (< w) ⇒ false (never
 * guess stagnation from too little signal).
 */
export function isStagnant(
  recentProgress: readonly number[],
  w: number = STAGNATION_WINDOW_W,
  delta: number = STAGNATION_DELTA,
): boolean {
  if (recentProgress.length < w) return false;
  return recentProgress.slice(-w).every((p) => p <= delta);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Module name to EvoTarget mapping. */
function moduleToTarget(name: string): EvoTarget {
  const lower = name.toLowerCase();
  if (lower === "mem") return "mem";
  if (lower === "cog") return "cog";
  if (lower === "rl") return "rl";
  return "harness";
}

/** Derive EvoRisk from improvement gap. */
function gapToRisk(gap: number): EvoRisk {
  if (gap > 0.5) return "high";
  if (gap > 0.25) return "medium";
  return "low";
}

/** Pick an action based on gap size. */
function gapToAction(gap: number, override?: EvoAction): EvoAction {
  if (override) return override;
  if (gap > 0.5) return "replace";
  if (gap > 0.25) return "tune";
  return "tune";
}

function shortId(): string {
  return Math.random().toString(16).slice(2, 14);
}

// ---------------------------------------------------------------------------
// ProposalGenerator
// ---------------------------------------------------------------------------

export class ProposalGenerator {
  private _config: Required<Omit<ProposalGeneratorConfig, "budget" | "dimensions">> & {
    budget: Required<ProposalBudgetConfig>;
    dimensions: ProposalDimension[];
  };

  constructor(config?: ProposalGeneratorConfig) {
    this._config = {
      maxN: config?.maxN ?? 3,
      improvementFactor: config?.improvementFactor ?? 0.15,
      minPotential: config?.minPotential ?? 0.05,
      actionMap: config?.actionMap ?? {},
      dimensions: config?.dimensions ?? [],
      budget: {
        enabled: config?.budget?.enabled ?? false,
        bMax: config?.budget?.bMax ?? EDIT_BUDGET_B_MAX,
        bMin: config?.budget?.bMin ?? EDIT_BUDGET_B_MIN,
        horizon: config?.budget?.horizon ?? EDIT_BUDGET_HORIZON,
        exploreReserve: config?.budget?.exploreReserve ?? EXPLORE_RESERVE,
      },
    };
  }

  /**
   * Generate EvoProposals from improvement and analysis reports.
   *
   * v6.2.0 E2: when `context.roundIndex` is supplied AND the budget is enabled,
   * the proposal count is capped by the annealed edit budget b_t (ruling R2:
   * `min(maxN, floor(b_t))`, never relaxing maxN), and a stagnation reserve
   * prioritizes candidates whose target is unexplored (correction A1: selection-
   * face protection only — no synthesized candidates).
   */
  generate(
    improvement: ImprovementReport,
    _analysis?: AnalysisReport,
    _snapshot?: HealthSnapshot,
    context?: GenerateContext,
  ): EvoProposal[] {
    const candidates = improvement.modules.filter(
      (m) => m.improvementPotential >= this._config.minPotential,
    );

    if (candidates.length === 0) return [];

    // v6.2.0 E2 — annealed budget (design §2.1) + stagnation reserve (§2.2).
    // Off path: `limit = maxN`, no reserve — identical to v6.1.0.
    let limit = this._config.maxN;
    let reserveCount = 0;
    let reserveTargets: EvoTarget[] = [];
    if (this._config.budget.enabled && context?.roundIndex !== undefined) {
      const bt = annealingBudget(
        context.roundIndex,
        this._config.budget.bMax,
        this._config.budget.bMin,
        this._config.budget.horizon,
      );
      limit = Math.min(this._config.maxN, Math.max(0, Math.floor(bt)));
      if (context.exploredTargets !== undefined && isStagnant(context.recentProgress ?? [])) {
        const explored = new Set(context.exploredTargets);
        reserveTargets = EVO_TARGETS.filter((tg) => !explored.has(tg));
        if (reserveTargets.length > 0) {
          reserveCount = Math.min(limit, Math.max(0, Math.floor(bt * this._config.budget.exploreReserve)));
        }
      }
    }

    const selected = selectModules(candidates, limit, reserveCount, reserveTargets);
    const proposals: EvoProposal[] = [];
    const now = Date.now();

    // probe-contrast P2: axis expansion. Empty config ⇒ `[undefined]` (legacy
    // single-track — no `dimension` stamped, one proposal per module).
    const axes: Array<ProposalDimension | undefined> =
      this._config.dimensions.length > 0 ? [...this._config.dimensions] : [undefined];

    for (const mod of selected) {
      const target: EvoTarget = moduleToTarget(mod.module);
      const gap = mod.improvementPotential;
      const action = gapToAction(gap, this._config.actionMap[target]);
      const risk = gapToRisk(gap);

      // Compute a representative current value — the worst metric average
      const metricValues = Object.values(mod.metricScores).map((m) => m.current);
      const currentValue =
        metricValues.length > 0
          ? metricValues.reduce((a, b) => a + b, 0) / metricValues.length
          : 0.5;

      const expectedValue = Math.min(
        1,
        currentValue + gap * this._config.improvementFactor,
      );

      // Build rationale from module data
      const trend = mod.trend;
      const trendLabel =
        trend === "declining"
          ? "declining trend"
          : trend === "improving"
            ? "improving trend"
            : "stable trend";

      // P2: one independent card per axis — same weakness, two nominations that
      // are never merged (distinct ids + distinct axis stamp).
      for (const dimension of axes) {
        const axisTag = dimension !== undefined ? `[axis:${dimension}] ` : "";
        const rationale = `${axisTag}[${target}] ${mod.module} has ${(gap * 100).toFixed(0)}% improvement potential (${trendLabel}). Action ${action} targets worst metrics with expected gain of +${((expectedValue - currentValue) * 100).toFixed(1)}%.`;

        proposals.push({
          id: shortId(),
          title: `${action} ${mod.module}`,
          targetModule: target,
          action,
          currentValue,
          expectedValue,
          risk,
          rationale,
          createdAt: now,
          ...(dimension !== undefined ? { dimension } : {}),
        });
      }
    }

    return proposals;
  }
}

/**
 * v6.2.0 E2 — selection with optional stagnation reserve (correction A1).
 *
 * Reserved slots are filled ONLY by natural candidates targeting an unexplored
 * target (in natural order); leftover reserved slots are forgone — never
 * backfilled and never synthesized. Non-reserved slots keep natural order.
 */
function selectModules(
  candidates: ModuleScore[],
  limit: number,
  reserveCount: number,
  reserveTargets: EvoTarget[],
): ModuleScore[] {
  if (limit <= 0) return [];
  if (reserveCount <= 0 || reserveTargets.length === 0) return candidates.slice(0, limit);
  const isUnexplored = (m: ModuleScore): boolean =>
    reserveTargets.includes(moduleToTarget(m.module));
  const reserved = candidates.filter(isUnexplored).slice(0, reserveCount);
  const normal = candidates.filter((m) => !isUnexplored(m)).slice(0, limit - reserveCount);
  return [...reserved, ...normal];
}
