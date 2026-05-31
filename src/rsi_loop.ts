/**
 * RSILoop — Orchestrates one complete Observe -> Analyze -> Propose -> Verify cycle.
 *
 * This is the top-level entry point for claw-rsi.  Each cycle:
 *
 *   1. OBSERVE  — Collects health metrics (Observer).
 *   2. ANALYZE  — Detects issues / improvement opportunities (Analyzer).
 *   3. PROPOSE  — Generates sandboxed improvement proposals (Proposer).
 *   4. VERIFY   — Validates proposals against gates (Verifier).
 *
 * The loop is stateless — all persistent state lives in claw-mem and the
 * downstream modules themselves.
 */

import { Observer, HealthSnapshot } from "./observer";
import { Analyzer, AnalysisReport } from "./analyzer";
import { Proposer, ImprovementProposal } from "./proposer";
import { Verifier, Verdict } from "./verifier";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Stages of one RSI cycle. */
export type CycleStage = "idle" | "observe" | "analyze" | "propose" | "verify" | "done";

/** Configuration for a single RSI run. */
export interface RSIConfig {
  /**
   * If true, proposals are computed but never applied.
   * @default false
   */
  dryRun?: boolean;

  /**
   * If true, proposals that pass verification are applied immediately.
   * @default false
   */
  autoApply?: boolean;

  /**
   * Maximum number of proposals generated per cycle.
   * @default 3
   */
  maxProposals?: number;

  /**
   * Optional — path / connection for claw-mem bridge.
   */
  memoryBackend?: string;
}

/** Result of one runCycle() call. */
export interface RSICycleResult {
  /** Whether the full cycle completed without a fatal error. */
  success: boolean;
  /** The stage at which the cycle failed (if any). */
  stageFailed: CycleStage | null;
  /** Health snapshot collected during the observe stage (null on early failure). */
  snapshot: HealthSnapshot | null;
  /** Analysis report from the analyze stage (null on early failure). */
  analysis: AnalysisReport | null;
  /** All proposals generated this cycle. */
  proposals: ImprovementProposal[];
  /** Proposals that were applied or are ready to apply. */
  applied: ImprovementProposal[];
  /** Proposals that were rejected. */
  rejected: ImprovementProposal[];
  /** Human-readable summary message. */
  message: string;
}

// ---------------------------------------------------------------------------
// RSILoop
// ---------------------------------------------------------------------------

export class RSILoop {
  config: RSIConfig;
  private _observer: Observer;
  private _analyzer: Analyzer;
  private _proposer: Proposer;
  private _verifier: Verifier;

  constructor(options?: {
    config?: RSIConfig;
    observer?: Observer;
    analyzer?: Analyzer;
    proposer?: Proposer;
    verifier?: Verifier;
  }) {
    this.config = {
      dryRun: false,
      autoApply: false,
      maxProposals: 3,
      ...(options?.config ?? {}),
    };
    this._observer = options?.observer ?? new Observer();
    this._analyzer = options?.analyzer ?? new Analyzer();
    this._proposer = options?.proposer ?? new Proposer();
    this._verifier = options?.verifier ?? new Verifier();
  }

  /** Execute one full Observe -> Analyze -> Propose -> Verify cycle. */
  runCycle(): RSICycleResult {
    // ---- OBSERVE ---------------------------------------------------------
    let snapshot: HealthSnapshot;
    try {
      snapshot = this._observer.collect();
    } catch (err) {
      return this._fail("observe", err);
    }

    // ---- ANALYZE ---------------------------------------------------------
    let analysis: AnalysisReport;
    try {
      analysis = this._analyzer.analyze(snapshot);
    } catch (err) {
      return this._fail("analyze", err);
    }

    // ---- PROPOSE ---------------------------------------------------------
    let proposals: ImprovementProposal[];
    try {
      proposals = this._proposer.propose(analysis, this.config.maxProposals ?? 3);
    } catch (err) {
      return this._fail("propose", err);
    }

    if (proposals.length === 0) {
      return {
        success: true,
        stageFailed: null,
        snapshot,
        analysis,
        proposals: [],
        applied: [],
        rejected: [],
        message: "No improvement proposals generated.",
      };
    }

    // ---- VERIFY ----------------------------------------------------------
    const applied: ImprovementProposal[] = [];
    const rejected: ImprovementProposal[] = [];

    for (const prop of proposals) {
      let verdict: Verdict;
      try {
        verdict = this._verifier.verify(prop, snapshot);
      } catch {
        rejected.push(prop);
        continue;
      }

      if (verdict.passed) {
        if (this.config.dryRun) {
          // Dry-run: count as applied (simulated) but don't actually apply.
          applied.push(prop);
        } else if (this.config.autoApply) {
          this._apply(prop);
          applied.push(prop);
        } else {
          // Default: human-review gate — mark as ready.
          applied.push(prop);
        }
      } else {
        rejected.push(prop);
      }
    }

    return {
      success: true,
      stageFailed: null,
      snapshot,
      analysis,
      proposals,
      applied,
      rejected,
      message: `Cycle complete. ${applied.length}/${proposals.length} proposals ready.`,
    };
  }

  // ------------------------------------------------------------------------
  // Internal helpers
  // ------------------------------------------------------------------------

  /** Apply a verified proposal to the target module (v0.1 placeholder). */
  private _apply(_proposal: ImprovementProposal): void {
    // v0.1: no-op.  Real integration with claw-gov / PEV-Loop in v1.0+.
  }

  private _fail(stage: CycleStage, err: unknown): RSICycleResult {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      stageFailed: stage,
      snapshot: null,
      analysis: null,
      proposals: [],
      applied: [],
      rejected: [],
      message: reason,
    };
  }
}
