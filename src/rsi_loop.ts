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

import { randomUUID } from "node:crypto";
import { Observer, HealthSnapshot } from "./observer.js";
import { Analyzer, AnalysisReport, extractErrorPatternEntries } from "./analyzer.js";
import { Proposer, ImprovementProposal } from "./proposer.js";
import { registerProposalPredictions } from "./evolution/prediction_ledger.js";
import { Verifier, Verdict } from "./verifier.js";
import { MemoryManagerSink, ErrorPatternSink } from "./error-pattern-sink.js";
import type { AttemptSink } from "./error-pattern-sink.js";
import { recordCardAttempt, completeCardAttempt } from "./attempt-ledger.js";
import type { AttemptEvaluation } from "./attempt-ledger.js";
import { ReflectStage } from "./reflect-stage.js";
import type { ReflectDraft } from "./reflect-stage.js";
import { recordCardProduction } from "./diagnostics/first_divergence_kpi.js";

// v2.0 — Evolution
import { ImprovementScorer } from "./cortex/improvement_scorer.js";
import type { ModuleMetrics } from "./cortex/improvement_scorer.js";

import type {
  EvoProposal,
  EvolveReport,
  ValidationResult,
  RollbackState,
  AuditEntry,
  CandidateRejection,
  EvoTarget,
  PruningSuggestion,
} from "./evolution/types.js";
import { EVO_TARGETS, TARGET_TO_COMPONENT } from "./evolution/types.js";
import { ProposalGenerator, STAGNATION_WINDOW_W, isStagnant } from "./evolution/proposal_generator.js";
import type { GenerateContext } from "./evolution/proposal_generator.js";
import { evaluatePruningAll } from "./evolution/structure_pruning.js";
import { ProposalValidator } from "./evolution/proposal_validator.js";
import type { HistoryStore, HistoryRecord } from "./history-store.js";
import { SCORE_DELTA_PRIMARY_KEYS } from "./interop/cycle-evidence.js";
import { AutoRollback } from "./evolution/auto_rollback.js";
import { AuditLineage } from "./evolution/audit_lineage.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Stages of one RSI cycle. */
export type CycleStage = "idle" | "observe" | "reflect" | "analyze" | "propose" | "verify" | "evolve" | "done";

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

  /**
   * v6.0.0-rc.2 (Evidence Interop, design §2.4): export each cycle's run-record
   * under `.devclaw/rsi-cycles/` for ledger consumers. Opt-in — default false
   * keeps existing users' behavior byte-identical. Degrades silently when the
   * optional claw-graph package is absent (never throws).
   */
  evidenceExport?: boolean;

  /**
   * v7 E1 (design §3): layer the evolution-candidate evidence six-tuple into
   * the exported run-record. Nested under `evidenceExport` — default false keeps
   * the CycleRecord byte-identical to rc.3 even when evidenceExport is on.
   * @default false
   */
  candidateEvidence?: boolean;

  /**
   * S2 (additive): attach the persisted experience-card provenance face to the
   * exported run-record. Default false keeps exports byte-identical.
   * @default false
   */
  experienceCards?: boolean;

  /**
   * v6.12 (SIM §4-2, additive): evolve-set task ids to pre-register for every
   * candidate generated in this cycle. Recorded to the durable prediction
   * ledger BEFORE validation/evaluation (verifiable pre-registration). Absent ⇒
   * candidates carry no prediction (observe gate allows, escape-logs).
   */
  predictedTaskIds?: string[];

  /**
   * v6.2.0 E2 (design §2.1/§2.2, ruling R1/R2): annealed edit budget b_t +
   * stagnation reserve for unexplored targets. Default false keeps the evolve
   * output byte-identical to v6.1.0 (the generator uses maxN unchanged).
   * @default false
   */
  annealingBudget?: boolean;

  /**
   * v6.2.0 E2 (design §2.3, ruling R4): pre-evaluation leakage critic gate
   * (ordered first). Default false keeps `gates[]` at the v6.1.0 three gates.
   * @default false
   */
  leakageCritic?: boolean;

  /**
   * v6.3.0 E3 (design §3, ruling R2): the three selection-side gates (noise
   * floor + within-band shaping + over-band cost). Default false keeps `gates[]`
   * byte-identical to E2 OFF.
   * @default false
   */
  selectionGates?: boolean;

  /**
   * v6.3.0 E3 (design §3, ruling R2): the DomainGuard gate (ModularRSI
   * verification trio merged into one gate, three segments). Default false.
   * @default false
   */
  domainGuard?: boolean;

  /**
   * v6.4.0 E4 (design §2.1–§2.3, ruling R5): structure-pruning suggestions
   * (window with no positive gain ⇒ report to the proposer + audit) and the
   * explore-first suppression of the E2 exploration reserve. Report plane only —
   * never in `gates[]`/the candidate pipeline, no auto-delete. Default false
   * keeps the evolve output byte-identical to v6.3.0.
   * @default false
   */
  structuralPruning?: boolean;

  /**
   * v6.13.0 (Mem-RSI 2.4, additive): SIM attempt pre-registration — record a
   * claw-mem card attempt (predictedIssueIds) before adopting this cycle's
   * proposals, and backfill fixed/missed after verify when evaluation evidence
   * is supplied. Default false keeps cycles byte-identical.
   *
   * Honest-backfill discipline (arXiv 2611.39847): a backfill is written to
   * claw-mem ONLY when `attemptEvaluation` carries >= 2 consistent rounds AND a
   * measured `baselineFlipRate`; otherwise the attempt stays non-backfilled and
   * claw-mem excludes it from effectiveness stats (no noise archived as gain).
   * @default false
   */
  simAttempts?: boolean;

  /** v6.13.0 (Mem-RSI 2.4) — issue ids the cycle's cards claim they will fix
   *  (host-supplied; the loop never invents issue identity). Required for
   *  pre-registration; absent/empty ⇒ skip with a warning, never fabricate. */
  predictedIssueIds?: string[];

  /** v6.13.0 (Mem-RSI 2.4) — host-supplied evaluation evidence for this cycle's
   *  attempts. Absent ⇒ attempts stay non-backfilled (honest default). */
  attemptEvaluation?: AttemptEvaluation;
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
  /** v6.13.0 (Mem-RSI 2.4) — run id used for this cycle's SIM card attempts.
   *  Present only when at least one attempt was pre-registered. */
  runId?: string;
}

/** v6.13.0 (Mem-RSI 2.4) — a card emitted this cycle, linked to its source. */
export interface EmittedCard {
  cardId: string;
  source: { kind: "finding"; metric: string } | { kind: "diagnosis" };
}

/**
 * v6.2.0 E2 — per-record progress for stagnation detection (ruling R3): the max
 * positive primary-key delta of the record's effect; 0 when absent (no source ⇒
 * no progress, never fabricated).
 */
function recordProgress(record: HistoryRecord): number {
  const delta = record.effect?.delta;
  if (delta == null) return 0;
  let best = 0;
  for (const key of SCORE_DELTA_PRIMARY_KEYS) {
    const value = delta[key];
    if (typeof value === "number" && Number.isFinite(value) && value > best) best = value;
  }
  return best;
}

/**
 * v6.4.0 E4 — attach pruning suggestions to a report (design §2.2). Empty ⇒ key
 * omitted (byte discipline, same convention as `rejections`).
 */
function withPruning(report: EvolveReport, suggestions: PruningSuggestion[]): EvolveReport {
  if (suggestions.length > 0) report.pruningSuggestions = suggestions;
  return report;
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

  // v5.6.0 — 错误模式卡存储面
  _errorPatternSink: ErrorPatternSink;

  // v6.13.0 — SIM attempt 写回面（缺省复用实现 AttemptSink 的 errorPatternSink）
  _attemptSink: AttemptSink | null;

  // v5.6.0 T4 — substage reflect（只读蒸馏；无 history 上下文 → 缺省 null 安全退化）
  _reflectStage: ReflectStage | null;
  _reflectBuffer: ReflectDraft[] = [];

  // v5.8.0 T1 — 分歧 ledger workspace（接线只记录；缺省 cwd，沿用 .devclaw/ 惯例）
  _divergenceLedgerWorkspace: string;

  // v6.2.0 E2 — 单调轮计数器（ruling R1：每 runCycle +1；重启归零 ⇒ 退火重启，如实文档化）
  _roundIndex = 0;
  // v6.2.0 E2 — 可选历史引用：仅用于停滞检测的进展/未探索 target 输入（无则退化，不造源）
  _historyStore: HistoryStore | null;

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
    // v5.6.0 — 错误模式卡存储面（缺省直连 MemoryManager）
    errorPatternSink?: ErrorPatternSink;
    // v6.13.0 — SIM attempt 写回面（缺省：errorPatternSink 为 MemoryManagerSink 时复用）
    attemptSink?: AttemptSink;
    // v5.6.0 T4 — reflect 蒸馏器（缺省 null：distill 空 → 出卡无 extraSignals，行为安全退化）
    reflectStage?: ReflectStage;
    // v5.8.0 T1 — 分歧 ledger workspace（测试注入临时目录；缺省 cwd）
    divergenceLedgerWorkspace?: string;
    // v6.2.0 E2 — 可选历史引用（停滞检测的进展/未探索 target 源；缺省 null ⇒ 退化）
    historyStore?: HistoryStore;
  }) {
    this.config = {
      dryRun: false,
      autoApply: false,
      maxProposals: 3,
      evidenceExport: false,
      candidateEvidence: false,
      experienceCards: false,
      annealingBudget: false,
      leakageCritic: false,
      selectionGates: false,
      domainGuard: false,
      structuralPruning: false,
      simAttempts: false,
      ...(options?.config ?? {}),
    };
    this._historyStore = options?.historyStore ?? null;
    this._observer = options?.observer ?? new Observer();
    this._analyzer = options?.analyzer ?? new Analyzer();
    this._proposer = options?.proposer ?? new Proposer();
    this._verifier = options?.verifier ?? new Verifier();
    this._errorPatternSink = options?.errorPatternSink ?? new MemoryManagerSink();
    this._attemptSink =
      options?.attemptSink ??
      (this._errorPatternSink instanceof MemoryManagerSink ? this._errorPatternSink : null);
    this._reflectStage = options?.reflectStage ?? null;
    this._divergenceLedgerWorkspace = options?.divergenceLedgerWorkspace ?? process.cwd();

    // v2.0 (v6.2.0 E2: the annealing-budget flag gates the default generator's
    // budget; an injected generator owns its own budget config)
    this._proposalGenerator =
      options?.proposalGenerator ??
      new ProposalGenerator({ budget: { enabled: this.config.annealingBudget === true } });
    this._proposalValidator = options?.proposalValidator ?? new ProposalValidator();
    this._autoRollback = options?.autoRollback ?? new AutoRollback();
    this._auditLineage = options?.auditLineage ?? new AuditLineage();
    this._improvementScorer = new ImprovementScorer();
  }

  /** Execute one full Observe -> Analyze -> Propose -> Verify -> Evolve cycle. */
  runCycle(): RSICycleResult {
    // v6.2.0 E2 — monotone round index for the annealing budget (ruling R1).
    const roundIndex = this._roundIndex++;

    // ---- OBSERVE ---------------------------------------------------------
    let snapshot: HealthSnapshot;
    try {
      snapshot = this._observer.collect();
    } catch (err) {
      return this._fail("observe", err);
    }

    // ---- REFLECT (v5.6.0 T4；observe 后、analyze 前；只读蒸馏不落盘) ----
    // 蒸馏失败 → 降级继续（纯观测环节失败不 fail 整个 cycle，§6.3）
    this._reflectBuffer = [];
    try {
      this._reflectBuffer = this._reflectStage?.distill() ?? [];
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.warn(`[rsi] reflect stage failed (degraded, cycle continues): ${reason}`);
    }

    // ---- ANALYZE ---------------------------------------------------------
    let analysis: AnalysisReport;
    try {
      analysis = this._analyzer.analyze(snapshot);
    } catch (err) {
      return this._fail("analyze", err);
    }

    // ---- v5.6.0 ERROR-PATTERN CARDS（analyze 成功后、propose 前；每张独立降级不断环）----
    // v6.13.0: 返回源链接条目，供 propose 后的 SIM attempt 预注册定位"提案对应的卡"。
    const emittedCards = this._emitErrorPatternCards(analysis);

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
        evolve = this._evolve(snapshot, analysis, [], roundIndex);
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

    // ---- v6.13.0 (Mem-RSI 2.4) — SIM attempt 预注册（采纳前；提案已产出、未 verify）----
    const simAttempts = this._recordSimAttempts(emittedCards, proposals);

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

    // ---- v6.13.0 (Mem-RSI 2.4) — verify 收尾回填（仅有评测证据时）----
    this._completeSimAttempts(simAttempts);

    // ---- EVOLVE (v2.0) ---------------------------------------------------
    let evolveReport: EvolveReport | null = null;
    try {
      evolveReport = this._evolve(snapshot, analysis, applied, roundIndex);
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
      ...(simAttempts !== null ? { runId: simAttempts.runId } : {}),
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
    roundIndex = 0,
  ): EvolveReport {
    const emptyReport: EvolveReport = {
      proposals: [],
      validated: [],
      rejected: [],
      rollbacks: [],
      auditLog: [],
    };

    // v6.4.0 E4 — pruning suggestions (report plane; independent of candidate
    // generation). Gated by `structuralPruning`; computed once and attached to
    // whichever report is returned.
    const pruningSuggestions =
      this.config.structuralPruning === true ? this._buildPruningSuggestions() : [];

    // 1. Build module metrics
    const modules = this._buildModuleMetrics(snapshot);
    if (modules.length === 0) return withPruning(emptyReport, pruningSuggestions);

    // 2. Score improvement potential
    const improvement = this._improvementScorer.score(modules);

    // 3. Generate EvoProposals (v6.2.0 E2: annealing budget + stagnation reserve)
    const evoProposals = this._proposalGenerator.generate(
      improvement,
      analysis,
      snapshot,
      this._buildGenerateContext(roundIndex),
    );

    for (const p of evoProposals) {
      this._auditLineage.recordGeneration(p);
    }

    // v6.12 (SIM §4-2): pre-register the cycle's evolve-set prediction BEFORE
    // validation/evaluation. Non-fatal: an invalid/duplicate record must not
    // break the cycle; the gate stays observe by default.
    if (this.config.predictedTaskIds !== undefined && this.config.predictedTaskIds.length > 0) {
      for (const p of evoProposals) p.predictedTaskIds = [...this.config.predictedTaskIds];
      try {
        registerProposalPredictions(
          this._divergenceLedgerWorkspace,
          evoProposals,
          this.config.predictedTaskIds,
        );
      } catch (err) {
        console.warn(
          `[rsi] prediction pre-registration failed (non-fatal): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    if (evoProposals.length === 0) {
      return withPruning(
        {
          proposals: [],
          validated: [],
          rejected: [],
          rollbacks: [],
          auditLog: this._auditLineage.export(),
        },
        pruningSuggestions,
      );
    }

    // 4. Validate proposals (v6.2.0 E2: leakage critic gate, ordered first;
    //    v6.3.0 E3: DomainGuard + three selection gates, additive at the front)
    const validations = this._proposalValidator.validateAll(evoProposals, {
      leakageEnabled: this.config.leakageCritic === true,
      selectionGatesEnabled: this.config.selectionGates === true,
      domainGuardEnabled: this.config.domainGuard === true,
    });
    const validated: EvoProposal[] = [];
    const rejectedEvo: EvoProposal[] = [];
    const humanRuling: EvoProposal[] = [];
    const rejections: CandidateRejection[] = [];

    for (const result of validations) {
      this._auditLineage.recordValidation(result.proposalId, result);
      const prop = evoProposals.find((p) => p.id === result.proposalId);
      if (!prop) continue;

      if (result.passed) {
        validated.push(prop);
        const baseline = this._snapshotToMetrics(snapshot);
        this._autoRollback.saveBaseline(prop, baseline);
        this._auditLineage.recordApplication(prop.id);
      } else if (result.requiresHumanRuling === true) {
        // Plan C exception channel: a protected-surface proposal carrying
        // `requiresHumanRuling` never enters the automatic pipeline — it stops
        // at the human ruling bucket (not validated, not a rejection).
        humanRuling.push(prop);
      } else {
        rejectedEvo.push(prop);
        const decisive = result.gates.find((g) => !g.passed);
        if (decisive !== undefined) {
          rejections.push({
            proposalId: prop.id,
            component: TARGET_TO_COMPONENT[prop.targetModule],
            hypothesis: prop.rationale,
            gate: decisive.gate,
            reason: decisive.reason,
          });
        }
      }
    }

    // 5. Check regressions
    const rollbacks = this._checkRollbacks(validated, snapshot);

    for (const rs of rollbacks) {
      if (rs.regressed) {
        this._auditLineage.recordRollback(rs.proposalId, rs);
      }
    }

    const report: EvolveReport = {
      proposals: evoProposals,
      validated,
      rejected: rejectedEvo,
      rollbacks,
      auditLog: this._auditLineage.export(),
    };
    // v6.2.0 E2 (ruling R5 = B2'): structured rejection reasons, gated by the
    // rejection-producing flags (all off ⇒ key absent ⇒ byte-identical to
    // v6.1.0); empty ⇒ key omitted. v6.3.0 E3 extends the gate to its two flags
    // (a selection/DomainGuard rejection is carried the same way).
    const carryRejections =
      this.config.leakageCritic === true ||
      this.config.selectionGates === true ||
      this.config.domainGuard === true;
    if (carryRejections && rejections.length > 0) {
      report.rejections = rejections;
    }
    // Plan C — human-ruling bucket (additive; key omitted when empty).
    if (humanRuling.length > 0) report.humanRuling = humanRuling;
    return withPruning(report, pruningSuggestions);
  }

  /**
   * v6.2.0 E2 — build the generate context (design §2.1/§2.2). History-derived
   * inputs (progress, explored targets) are only available when a HistoryStore
   * was injected; without it the stagnation branch degrades (no reserve) rather
   * than fabricating a source. Progress per record = max positive primary-key
   * delta (ruling R3).
   */
  _buildGenerateContext(roundIndex: number): GenerateContext {
    const ctx: GenerateContext = { roundIndex };
    if (this._historyStore !== null) {
      const records = this._historyStore.getAll();
      const explored = new Set<EvoTarget>();
      for (const r of records) explored.add(r.targetModule);
      ctx.exploredTargets = [...explored];
      ctx.recentProgress = records.map(recordProgress).slice(-STAGNATION_WINDOW_W);
    }
    return ctx;
  }

  /**
   * v6.4.0 E4 — build structure-pruning suggestions (design §2.1/§2.2, rulings
   * R1/R2/R3/R7). Report plane only: never enters `gates[]`/the candidate
   * pipeline, and no deletion path exists (GAI read-only). Without a HistoryStore
   * there is no evidence source ⇒ no suggestions (no fabrication). Targets in the
   * current E2 exploration-reserve set are suppressed this round (ruling R3:
   * explore-first, prune-later).
   */
  _buildPruningSuggestions(): PruningSuggestion[] {
    if (this._historyStore === null) return [];
    const records = this._historyStore.getAll();
    const byTarget = new Map<EvoTarget, HistoryRecord[]>();
    for (const r of records) {
      const bucket = byTarget.get(r.targetModule);
      if (bucket === undefined) byTarget.set(r.targetModule, [r]);
      else bucket.push(r);
    }
    return evaluatePruningAll(byTarget, this._exploreReserveSet(records));
  }

  /**
   * v6.4.0 E4 (ruling R3) — the E2 exploration-reserve set: when progress is
   * stagnant, targets with no history records are reserved for exploration and
   * must not be suggested for pruning this round (same definition as E2's
   * `selectModules` reserve). Not stagnant ⇒ empty set.
   */
  _exploreReserveSet(records: HistoryRecord[]): Set<EvoTarget> {
    const explored = new Set<EvoTarget>();
    for (const r of records) explored.add(r.targetModule);
    const recentProgress = records.map(recordProgress).slice(-STAGNATION_WINDOW_W);
    if (!isStagnant(recentProgress)) return new Set();
    return new Set(EVO_TARGETS.filter((tg) => !explored.has(tg)));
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
  // v5.6.0 — Error pattern cards
  // ------------------------------------------------------------------------

  /**
   * 错误模式卡产出（T3 + T4）：analyze 报告 + reflect 失败诊断（extraSignals）→
   * 规则提取（≤MAX_CARDS_PER_CYCLE）→ sink 查重：命中 → recordHit（edit-on-recur
   * 不建新卡）；未命中 → store（新卡）。每张卡独立 try/catch → console.warn 降级，
   * 前卡失败不阻断后卡与主环（与 _evolve 非致命异常哲学一致）。
   * T4：reflect 蒸馏的 failure-diagnosis 草稿作为 extraSignals 汇入（单一出口 analyze，
   * 设计 §5.2 D2——reflect 不直接出卡）。
   */
  _emitErrorPatternCards(analysis: AnalysisReport): EmittedCard[] {
    const diagnoses = this._reflectBuffer
      .filter(d => d.kind === "failure-diagnosis")
      .map(d => ({ content: d.content, relatedProposalIds: d.relatedProposalIds }));
    const entries = extractErrorPatternEntries(analysis, diagnoses);
    const emitted: EmittedCard[] = [];
    for (const entry of entries) {
      try {
        const hits = this._errorPatternSink.match(entry.draft.errorSignature.symptom, 3);
        if (hits.length > 0) {
          this._errorPatternSink.recordHit(hits[0].cardId);
          emitted.push({ cardId: hits[0].cardId, source: entry.source });
        } else {
          const stored = this._errorPatternSink.store(entry.draft);
          if (stored) {
            emitted.push({ cardId: stored.cardId, source: entry.source });
            // v5.8.0 T1 接线（设计 §3.4）：ledger 只记录、产卡 trigger/选择零改动
            try {
              recordCardProduction(this._divergenceLedgerWorkspace, stored.cardId);
            } catch (err) {
              const reason = err instanceof Error ? err.message : String(err);
              console.warn(`[rsi] divergence ledger append failed: ${reason}`);
            }
          }
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        console.warn(`[rsi] error-pattern sink failed: ${reason}`);
      }
    }
    return emitted;
  }

  // ------------------------------------------------------------------------
  // v6.13.0 (Mem-RSI 2.4) — SIM attempt wiring
  // ------------------------------------------------------------------------

  /**
   * 采纳前登记 SIM attempt：只对"本次提案对应的 finding 卡"登记（diagnosis 卡
   * 无对应提案，不参与预注册）。宿主必须提供 predictedIssueIds —— claw-rsi 不
   * 发明问题实例身份。单卡失败 warn 后继续（与卡产出同款非致命哲学）。
   */
  _recordSimAttempts(
    emitted: readonly EmittedCard[],
    proposals: readonly ImprovementProposal[],
  ): { runId: string; cardIds: string[] } | null {
    if (this.config.simAttempts !== true) return null;
    const sink = this._attemptSink;
    if (sink === null) {
      console.warn("[rsi] sim attempts enabled but no attempt sink is available; skipping");
      return null;
    }
    const predictedIssueIds = this.config.predictedIssueIds ?? [];
    if (predictedIssueIds.length === 0) {
      console.warn("[rsi] sim attempts enabled but predictedIssueIds is empty; skipping pre-registration");
      return null;
    }
    const proposalMetrics = new Set(proposals.map(p => p.sourceFinding));
    const targets = emitted.filter(
      (card): card is EmittedCard & { source: { kind: "finding"; metric: string } } =>
        card.source.kind === "finding" && proposalMetrics.has(card.source.metric),
    );
    if (targets.length === 0) return null;

    const runId = `rsi-${randomUUID()}`;
    const cardIds: string[] = [];
    for (const card of targets) {
      try {
        recordCardAttempt(this._divergenceLedgerWorkspace, sink, {
          cardId: card.cardId,
          runId,
          predictedIssueIds,
        });
        cardIds.push(card.cardId);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        console.warn(`[rsi] sim attempt pre-registration failed for ${card.cardId} (non-fatal): ${reason}`);
      }
    }
    return cardIds.length > 0 ? { runId, cardIds } : null;
  }

  /**
   * verify 收尾回填：仅当宿主提供评测证据才尝试完成（>=2 轮一致 + 噪声基线由
   * attempt-ledger 的诚实门机械校验）；缺证据 → attempt 保持 non-backfilled，
   * claw-mem 统计自动排除（不把噪声当收益存档）。
   */
  _completeSimAttempts(cycle: { runId: string; cardIds: string[] } | null): void {
    if (cycle === null) return;
    const sink = this._attemptSink;
    if (sink === null) return;
    const evaluation = this.config.attemptEvaluation;
    if (evaluation === undefined) return;
    for (const cardId of cycle.cardIds) {
      try {
        completeCardAttempt(this._divergenceLedgerWorkspace, sink, {
          cardId,
          runId: cycle.runId,
          evaluation,
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        console.warn(`[rsi] sim attempt completion failed for ${cardId} (non-fatal): ${reason}`);
      }
    }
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
