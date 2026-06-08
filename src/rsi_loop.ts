/**
 * RSILoop — Orchestrates one complete Observe -> Analyze -> Propose -> Verify -> Evolve cycle.
 *
 * Each cycle:
 *
 *   1. OBSERVE  — Collects health metrics (Observer).
 *   2. ANALYZE  — Detects issues / improvement opportunities (Analyzer).
 *   3. PROPOSE  — Generates sandboxed improvement proposals (Proposer).
 *   4. VERIFY   — Validates proposals against gates (Verifier).
 *   5. EVOLVE   — Auto-fix engine: scores, generates EvoProposals, validates,
 *                 baselines, and detects regressions (v2.0).
 *
 * The loop is stateless — all persistent state lives in claw-mem and the
 * downstream modules themselves.
 */

import { Observer, HealthSnapshot } from "./observer.js";
import { Analyzer, AnalysisReport } from "./analyzer.js";
import { Proposer, ImprovementProposal } from "./proposer.js";
import { Verifier, Verdict } from "./verifier.js";

// v2.0 — Evolution
import { ImprovementScorer } from "./cortex/improvement_scorer.js";
import type { ModuleMetrics } from "./cortex/improvement_scorer.js";

import type {
  EvoProposal,
  EvolveReport,
  ValidationResult,
  RollbackState,
  AuditEntry,
} from "./evolution/types.js";
import { ProposalGenerator } from "./evolution/proposal_generator.js";
import { ProposalValidator } from "./evolution/proposal_validator.js";
import { AutoRollback } from "./evolution/auto_rollback.js";
import { AuditLineage } from "./evolution/audit_lineage.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Stages of one RSI cycle. */
export type CycleStage = "idle" | "observe" | "analyze" | "propose" | "verify" | "evolve" | "done";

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
  /** Evolution report from the evolve stage (v2.0). null if evolve stage skipped or failed. */
  evolve: EvolveReport | null;
  /** Human-readable summary message. */
  message: string;
}

// ---------------------------------------------------------------------------
// RSILoop
// ---------------------------------------------------------------------------

export class RSILoop {
  config: RSIConfig;
  _observer: Observer;
  _analyzer: Analyzer;
  _proposer: Proposer;
  _verifier: Verifier;

  // v2.0 — Evolution
  _proposalGenerator: ProposalGenerator;
  _proposalValidator: ProposalValidator;
  _autoRollback: AutoRollback;
  _auditLineage: AuditLineage;
  _improvementScorer: ImprovementScorer;

  constructor(options?: {
    config?: RSIConfig;
    observer?: Observer;
    analyzer?: Analyzer;
    proposer?: Proposer;
    verifier?: Verifier;
    proposalGenerator?: ProposalGenerator;
    proposalValidator?: ProposalValidator;
    autoRollback?: AutoRollback;
    auditLineage?: AuditLineage;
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

    // v2.0
    this._proposalGenerator = options?.proposalGenerator ?? new ProposalGenerator();
    this._proposalValidator = options?.proposalValidator ?? new ProposalValidator();
    this._autoRollback = options?.autoRollback ?? new AutoRollback();
    this._auditLineage = options?.auditLineage ?? new AuditLineage();
    this._improvementScorer = new ImprovementScorer();
  }

  /** Execute one full Observe -> Analyze -> Propose -> Verify -> Evolve cycle. */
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
      // v2.0 — still run evolve even with no proposals
      let evolve: EvolveReport | null = null;
      try {
        evolve = this._evolve(snapshot, analysis, []);
      } catch {
        // non-fatal
      }

      return {
        success: true,
        stageFailed: null,
        snapshot,
        analysis,
        proposals: [],
        applied: [],
        rejected: [],
        evolve,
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
          applied.push(prop);
        } else if (this.config.autoApply) {
          this._apply(prop);
          applied.push(prop);
        } else {
          applied.push(prop);
        }
      } else {
        rejected.push(prop);
      }
    }

    // ---- EVOLVE (v2.0) ---------------------------------------------------
    let evolveReport: EvolveReport | null = null;
    try {
      evolveReport = this._evolve(snapshot, analysis, applied);
    } catch {
      // Non-fatal: evolve failure should not fail the whole cycle.
    }

    return {
      success: true,
      stageFailed: null,
      snapshot,
      analysis,
      proposals,
      applied,
      rejected,
      evolve: evolveReport,
      message: `Cycle complete. ${applied.length}/${proposals.length} proposals ready.`,
    };
  }

  // ------------------------------------------------------------------------
  // Evolution helpers (v2.0)
  // ------------------------------------------------------------------------

  /**
   * Run the evolve stage: score → generate EvoProposals → validate →
   * save baselines → check regressions → audit tracking.
   */
  _evolve(
    snapshot: HealthSnapshot,
    analysis: AnalysisReport,
    _applied: ImprovementProposal[],
  ): EvolveReport {
    const emptyReport: EvolveReport = {
      proposals: [],
      validated: [],
      rejected: [],
      rollbacks: [],
      auditLog: [],
    };

    // 1. Build module metrics
    const modules = this._buildModuleMetrics(snapshot);
    if (modules.length === 0) return emptyReport;

    // 2. Score improvement potential
    const improvement = this._improvementScorer.score(modules);

    // 3. Generate EvoProposals
    const evoProposals = this._proposalGenerator.generate(improvement, analysis, snapshot);

    for (const p of evoProposals) {
      this._auditLineage.recordGeneration(p);
    }

    if (evoProposals.length === 0) {
      return {
        proposals: [],
        validated: [],
        rejected: [],
        rollbacks: [],
        auditLog: this._auditLineage.export(),
      };
    }

    // 4. Validate proposals
    const validations = this._proposalValidator.validateAll(evoProposals);
    const validated: EvoProposal[] = [];
    const rejectedEvo: EvoProposal[] = [];

    for (const result of validations) {
      this._auditLineage.recordValidation(result.proposalId, result);
      const prop = evoProposals.find((p) => p.id === result.proposalId);
      if (!prop) continue;

      if (result.passed) {
        validated.push(prop);
        const baseline = this._snapshotToMetrics(snapshot);
        this._autoRollback.saveBaseline(prop, baseline);
        this._auditLineage.recordApplication(prop.id);
      } else {
        rejectedEvo.push(prop);
      }
    }

    // 5. Check regressions
    const rollbacks = this._checkRollbacks(validated, snapshot);

    for (const rs of rollbacks) {
      if (rs.regressed) {
        this._auditLineage.recordRollback(rs.proposalId, rs);
      }
    }

    return {
      proposals: evoProposals,
      validated,
      rejected: rejectedEvo,
      rollbacks,
      auditLog: this._auditLineage.export(),
    };
  }

  /**
   * Convert HealthSnapshot into ModuleMetrics[] using sourceLabels.
   */
  _buildModuleMetrics(snapshot: HealthSnapshot): ModuleMetrics[] {
    const { sourceLabels } = snapshot;
    const metricsByModule: Record<string, Record<string, number>> = {};

    const snap = snapshot as unknown as Record<string, number>;
    for (const [key, label] of Object.entries(sourceLabels)) {
      if (label && label !== "system") {
        if (!metricsByModule[label]) metricsByModule[label] = {};
        metricsByModule[label][key] = snap[key] ?? 0;
      }
    }

    return Object.entries(metricsByModule).map(([module, metrics]) => ({
      module,
      metrics,
    }));
  }

  /**
   * Convert snapshot to a flat metric record for baseline storage.
   */
  _snapshotToMetrics(snapshot: HealthSnapshot): Record<string, number> {
    return {
      healthScore: snapshot.healthScore,
      coverageScore: snapshot.coverageScore,
      performanceScore: snapshot.performanceScore,
    };
  }

  /**
   * Check all validated proposals for regression against baselines.
   */
  _checkRollbacks(
    validated: EvoProposal[],
    snapshot: HealthSnapshot,
  ): RollbackState[] {
    const currentMetrics = this._snapshotToMetrics(snapshot);
    const results: RollbackState[] = [];

    for (const prop of validated) {
      const state = this._autoRollback.checkRegression(prop, currentMetrics);
      results.push(state);
    }

    return results;
  }

  // ------------------------------------------------------------------------
  // Internal helpers
  // ------------------------------------------------------------------------

  /** Apply a verified proposal to the target module (v0.1 placeholder). */
  _apply(_proposal: ImprovementProposal): void {
    // v0.1: no-op.  Real integration with claw-gov / PEV-Loop in v1.0+.
  }

  _fail(stage: CycleStage, err: unknown): RSICycleResult {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      stageFailed: stage,
      snapshot: null,
      analysis: null,
      proposals: [],
      applied: [],
      rejected: [],
      evolve: null,
      message: reason,
    };
  }
}
