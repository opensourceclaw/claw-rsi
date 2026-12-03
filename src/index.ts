/**
 * claw-rsi — Recursive Self-Improvement loop for OpenClaw agents.
 *
 * Public API exports.
 */

export { Observer, HealthSnapshot, MetricCollector } from "./observer.js";
export { Analyzer, AnalysisReport, Finding, Severity } from "./analyzer.js";
export { Proposer, ImprovementProposal, ProposalDomain, createProposal } from "./proposer.js";
export type { RegressionDeclaration } from "./proposer.js";
export { Verifier, Verdict } from "./verifier.js";
export { RSILoop, RSIConfig, RSICycleResult, CycleStage, EmittedCard } from "./rsi_loop.js";
export {
  createMemCollectors,
  memHitRateCollector,
  coverageScoreCollector,
  performanceScoreCollector,
  memHealthScoreCollector,
} from "./mem_collectors.js";

// v1.0 — claw-cog bridge
export {
  createCogCollectors,
  cogConfidenceCollector,
  cogCalibrationCollector,
  cogTemporalCollector,
} from "./cog_collectors.js";

// v1.0 — claw-rl bridge
export {
  createRlCollectors,
  rlTrainingProgressCollector,
  rlRewardWeightCollector,
} from "./rl_collectors.js";

// v2.1 — claw-ctx bridge
export {
  createCtxCollectors,
  ctxHealthCollector,
  ctxCoverageCollector,
  ctxPerformanceCollector,
} from "./ctx_collectors.js";

// v2.2 — claw-sec bridge
export {
  createSecCollectors,
  secHealthCollector,
  secCoverageCollector,
  secPerformanceCollector,
} from "./sec_collectors.js";

// v2.2 — claw-gov bridge
export {
  createGovCollectors,
  govHealthCollector,
  govCoverageCollector,
  govPerformanceCollector,
} from "./gov_collectors.js";

// v2.3 — Extended module bridges
export {
  createEvaCollectors, evaHealthCollector, evaCoverageCollector, evaPerformanceCollector,
  createObsCollectors, obsHealthCollector, obsCoverageCollector, obsPerformanceCollector,
  createLinkCollectors, linkHealthCollector, linkCoverageCollector, linkPerformanceCollector,
  createNetCollectors, netHealthCollector, netCoverageCollector, netPerformanceCollector,
  createNeoclawCollectors, neoclawHealthCollector, neoclawCoverageCollector, neoclawPerformanceCollector,
} from "./ext_collectors.js";

// v1.0 — Cortex modules
export { FailureAggregator } from "./cortex/failure_aggregator.js";
export type { FailureSignal, AggregatedFailure, AggregationReport, FailureTrend } from "./cortex/failure_aggregator.js";
export { ImprovementScorer } from "./cortex/improvement_scorer.js";
export type { ModuleMetrics, ModuleScore, ImprovementReport, TrendDirection } from "./cortex/improvement_scorer.js";

export type { TypedFailureSignal, FailureSeverityLevel } from "./cortex/types.js";

// v2.0 — Evolution (Auto-Fix Engine)
export {
  ProposalGenerator,
  annealingBudget,
  isStagnant,
  EDIT_BUDGET_B_MAX,
  EDIT_BUDGET_B_MIN,
  EDIT_BUDGET_HORIZON,
  STAGNATION_WINDOW_W,
  STAGNATION_DELTA,
  EXPLORE_RESERVE,
} from "./evolution/proposal_generator.js";
export type { ProposalGeneratorConfig, ProposalBudgetConfig, GenerateContext } from "./evolution/proposal_generator.js";
export {
  ProposalValidator,
  LEAKAGE_BENCHMARK_MARKERS,
  LEAKAGE_LAZY_ACTIONS,
  LEAKAGE_REASON_BENCHMARK,
  LEAKAGE_REASON_LAZY,
  ALWAYS_ON_TEMPLATE_MARKERS,
  FORM_CONTRACT_REASON_TRIGGER,
  FORM_CONTRACT_REASON_TEMPLATE,
  FORM_CONTRACT_REASON_SCRIPT,
} from "./evolution/proposal_validator.js";
export type { ValidatorConfig, ValidateOptions, CandidateGateInput } from "./evolution/proposal_validator.js";
// v6.3.0 E3 — selection-side gates + DomainGuard
export {
  SELECTION_S_STAR,
  NOISE_FLOOR_DELTA,
  SHAPING_W_S,
  SHAPING_W_C,
  SHAPING_W_N,
  COST_BETA0,
  COST_BETA1,
  STRUCTURAL_NOVELTY_COMPONENTS,
  MODULE_SCOPE_WINDOW,
  NOISE_FLOOR_REASON_UNSOURCED,
  NOISE_FLOOR_REASON_UNCALIBRATED,
  NOISE_FLOOR_REASON_RESAMPLE_MODEL,
  NOISE_FLOOR_REASON_BELOW,
  SHAPING_REASON_UNSOURCED,
  SHAPING_REASON_NONPOSITIVE,
  COST_REASON_UNSOURCED,
  COST_REASON_OVER_BAND,
  isStructuralNovelty,
  resolveCostDelta,
  noiseFloorGate,
  shapingGate,
  costGate,
  evaluateSelectionGates,
  evaluateDomainGuard,
} from "./evolution/selection_gates.js";
export type { SelectionGateInput, DomainGuardInput } from "./evolution/selection_gates.js";
// v6.4.0 E4 — structure pruning (report plane; no auto-delete path)
export {
  PRUNE_WINDOW,
  PRUNE_MIN_SAMPLES,
  PRUNE_GAIN_EPS,
  isPositiveGain,
  evaluatePruning,
  evaluatePruningAll,
} from "./evolution/structure_pruning.js";
export type { PruningInput, PruningRecordView } from "./evolution/structure_pruning.js";
// v6.5.0 — repeatable-evaluation baseline harness (δ calibration; three-tier honesty)
export {
  CALIBRATION_N_DEFAULT,
  CALIBRATION_BLOCK_LENGTH_DEFAULT,
  CALIBRATION_SEED_DEFAULT,
  CALIBRATION_MIN_SAMPLES,
  RESAMPLE_MODEL_SOURCE,
  OBSERVED_SOURCE,
  mulberry32,
  resamplePlain,
  resampleBlock,
  calibrateReplay,
} from "./replay/calibrator.js";
export type {
  CalibrationSource,
  CalibrationInput,
  CalibrationResult,
  SpreadStat,
} from "./replay/calibrator.js";
export {
  CALIBRATION_RELPATH,
  loadCalibrationRecords,
  appendCalibrationRecord,
  resolveCalibrationDelta,
  runCalibration,
} from "./replay/calibration-ledger.js";
export type {
  CalibrationRecord,
  CalibrationRecordSource,
  ResolvedCalibration,
  RunCalibrationOptions,
  RunCalibrationResult,
} from "./replay/calibration-ledger.js";
export { aggregateAppliedScore, evaluateAcceptanceNoiseFloor } from "./replay/acceptance-score.js";
export type { AppliedScore, AcceptanceNoiseFloorInput } from "./replay/acceptance-score.js";
export { AutoRollback } from "./evolution/auto_rollback.js";
export type { RollbackConfig, BaselineStore } from "./evolution/auto_rollback.js";
export { AuditLineage } from "./evolution/audit_lineage.js";
export type {
  EvoProposal,
  EvoTarget,
  EvoAction,
  EvoRisk,
  ProposalDimension,
  ProposalForm,
  GateName,
  GateResult,
  GateSegment,
  GateSegmentStatus,
  ValidationResult,
  RollbackState,
  AuditEntry,
  CandidateRejection,
  CandidatePrediction,
  PruningSuggestion,
  PruningWindow,
  PruningGainSummary,
  EvolveReport,
} from "./evolution/types.js";

// v5.0 — Capability Layer
export { RSICapability } from "./capability/index.js";
export type { IRSICapability, PatternSummary } from "./capability/index.js";

// v5.1.0 — Scheduler
export { RSIScheduler } from "./scheduler.js";
export type { SchedulerConfig, SchedulerState } from "./scheduler.js";

// v5.1.0 — Plugin Tools
export { rsiRunCycle } from "./tools/rsi_run_cycle.js";
export type { RunCycleInput, RunCycleOutput } from "./tools/rsi_run_cycle.js";
export { rsiStatus } from "./tools/rsi_status.js";
export type { StatusInput, StatusOutput } from "./tools/rsi_status.js";
export { rsiPullSignals } from "./tools/rsi_pull_signals.js";
export type { PullSignalsInput, PullSignalsOutput } from "./tools/rsi_pull_signals.js";

// v5.2.0 — Effect Tracking & Proposal Prioritization
export { EffectTracker } from "./effect-tracker.js";
export type { EffectRecord, EffectSummary, PrecisionFace, WindowScan } from "./effect-tracker.js";
export { ProposalScorer, FORM_COST_MAP, FORM_COST_NEUTRAL } from "./proposal-scorer.js";
export type { ProposalScore } from "./proposal-scorer.js";
export { ProposalQueue } from "./proposal-queue.js";
export type { ProposalStatus, QueueEntry } from "./proposal-queue.js";

// v5.6.0 — substage reflect（只读蒸馏，内存草稿）
export { ReflectStage } from "./reflect-stage.js";
export type { ReflectDraft } from "./reflect-stage.js";

// v5.3.0 — History Analysis & RL Feedback
export { HistoryStore } from "./history-store.js";
export type { HistoryRecord, HistoryQuery } from "./history-store.js";
export { PatternAnalyzer } from "./pattern-analyzer.js";
export type { PatternInsight, InsightType } from "./pattern-analyzer.js";
export { SuccessRateStats } from "./success-rate-stats.js";
export type { CategoryStat, ModuleActionPairStat, ROIEntry, SuccessRateReport } from "./success-rate-stats.js";
export { RLFeedback } from "./rl-feedback.js";
export type { RLFSignal, RLFFeedback } from "./rl-feedback.js";

// v6.6.0 — Sandbox apply→measure loop
export {
  validatePayload,
  loadPayload,
  loadPayloadsFromDir,
  isSafeRelativePath,
} from "./sandbox/payload.js";
export type { CandidatePayload, PayloadFile, PayloadValidation, SandboxTargetModule } from "./sandbox/payload.js";
export { createWorktree, applyPayload, teardownWorktree, withWorktree } from "./sandbox/apply-runner.js";
export type { WorktreeHandle, ApplyRunnerOptions, CommandRunner } from "./sandbox/apply-runner.js";
export { runMeasurement, defaultArtifactPaths, JSON_OUTPUT_TOKEN } from "./sandbox/measure-runner.js";
export type { MeasureResult, MeasureRunnerOptions, MeasureCommandRunner } from "./sandbox/measure-runner.js";
export { loadMeasureRuns, appendMeasureRun, MEASURE_RUNS_RELPATH } from "./sandbox/run-ledger.js";
export type { MeasureRunEntry } from "./sandbox/run-ledger.js";
export {
  SandboxMeasureLoop,
  labelMeasureEffect,
  feedObservedCalibration,
  observedSpread,
  sampleStd,
  OBSERVED_CALIBERS,
  MEASURE_MAX_CANDIDATES_DEFAULT,
  MEASURE_SINGLE_TIMEOUT_MS_DEFAULT,
  MEASURE_CONSECUTIVE_FAILURE_LIMIT_DEFAULT,
  MEASURE_MIN_SCORE_DEFAULT,
} from "./sandbox/measure-loop.js";
export { buildBehaviorContrast, CONTRAST_STEPS } from "./sandbox/contrast.js";
export type {
  BehaviorContrast,
  ContrastSide,
  ContrastDifference,
  BuildContrastInput,
} from "./sandbox/contrast.js";
export type {
  MeasureLoopConfig,
  MeasureLoopOptions,
  MeasureCycleOutcome,
  MeasureEffect,
  ObservedFeedResult,
} from "./sandbox/measure-loop.js";
export {
  ADMISSION_RULE,
  ADMISSION_DELTA_DEFAULT,
  ADMISSION_CANDIDATES_PER_CYCLE_DEFAULT,
  ADMISSION_ROUNDS_DEFAULT,
  ADMISSION_VALIDATION_SAMPLES_DEFAULT,
  ADMISSION_PRIMARY_METRIC_DEFAULT,
  ADMISSION_CONFIG_DEFAULT,
  hoeffdingUpperBound,
  evaluateAdmission,
  candidateConstructionSource,
  freshValidationSource,
  pairedDelta,
} from "./sandbox/admission.js";
export type {
  AdmissionConfig,
  AdmissionResult,
  EvaluateAdmissionInput,
} from "./sandbox/admission.js";

// S4 — Environment abstraction
export { WorkspaceEnvironment } from "./environment/workspace-environment.js";
export { ContainerEnvironment } from "./environment/container-environment.js";
export {
  ActionsRunnerEnvironment,
  collectActionsRunnerFingerprint,
} from "./environment/actions-runner-environment.js";
export type {
  ActionsRunnerFingerprint,
  ActionsRunnerEnvironmentOptions,
  ProbeCommandResult,
  ProbeCommandRunner,
} from "./environment/actions-runner-environment.js";
export {
  ENVIRONMENT_PROFILE_IDS,
  ENVIRONMENT_PROFILE_VERSION,
  environmentRegime,
  environmentTaskRegime,
  environmentProfileRef,
  createEnvironmentProfiles,
  registerEnvironmentProfiles,
  createEnvironmentRouter,
} from "./environment/environment-profiles.js";
export type { EnvironmentProfileKind } from "./environment/environment-profiles.js";
export {
  ContentAddressedProfileRegistry,
  computeProfileHash,
  harnessProfilesRoot,
  HARNESS_PROFILES_RELPATH,
} from "./environment/profile-registry.js";
export {
  SingleProfileRouter,
  RegimeTagRouter,
  DEFAULT_REGIME_CONFIDENCE_MIN,
} from "./environment/profile-router.js";
export { makeTaskEnvelope } from "./environment/task-envelope.js";
export type { TaskEnvelopeInput } from "./environment/task-envelope.js";
export {
  DISABLED_COST_GATE,
  EQUIVALENCE_TOLERANCE_DEFAULT,
  TASK_FORBIDDEN_PERMISSION_KEYS,
  assertTaskCarriesNoPermissions,
  compareMetric,
} from "./environment/types.js";
export type {
  Environment,
  EnvironmentKind,
  EnvironmentCapabilities,
  RegimeLabel,
  RevealStamp,
  TaskEnvelope,
  TaskQuery,
  TaskSupplyFace,
  PrepareInput,
  MeasureHandle,
  MeasureSpec,
  MeasureRequest,
  Measurement,
  MeasureFace,
  RecoveryScope,
  RecoveryPoint,
  RestoreResult,
  RecoveryFace,
  SurfaceKind,
  HarnessProfile,
  ProfileSummary,
  ProfileRegistry,
  ProfileRouter,
  CostGate,
  CostGateInput,
  CostGateDecision,
  MetricKind,
  MetricComparison,
} from "./environment/types.js";

// devclaw-pipeline bridge (2026-10-20)
export {
  DEVCLAW_FIELD_MAP,
  runLedgerToPipelineState,
  devclawTrajectoryGap,
  devclawStateToTrajectory,
  buildDevclawImportBatch,
} from "./interop/devclaw_adapter.js";
export type {
  DevclawPipelineState,
  DevclawGateDoc,
  DevclawImportEntry,
  DevclawBatchItem,
  DevclawFieldGap,
  DevclawMappingMode,
  MappedDevclawTrajectory,
} from "./interop/devclaw_adapter.js";

// S3 — task bank, drift detection, admission gates
export { JsonTaskBank, TASK_BANK_RELPATH } from "./environment/task-bank.js";
export type {
  TaskBankRecord,
  TaskBankAddInput,
  TaskBankOptions,
} from "./environment/task-bank.js";
export { monitorTrajectory } from "./diagnostics/trajectory_monitor.js";
export type {
  TrajectorySignal,
  TrajectorySignalKind,
  TrajectoryMonitorInput,
} from "./diagnostics/trajectory_monitor.js";
export {
  detectBehaviorDrift,
  BEHAVIOR_DRIFT_WINDOW_DEFAULT,
  BEHAVIOR_DRIFT_THRESHOLD_DEFAULT,
} from "./diagnostics/behavior_drift.js";
export type {
  TaskRunOutcome,
  WindowStats,
  BehaviorDriftSignal,
  BehaviorDriftOptions,
} from "./diagnostics/behavior_drift.js";
export {
  monitorBehaviorVectors,
  buildBehaviorBaseline,
  loadBehaviorVectors,
  appendAlerts,
  BEHAVIOR_VECTOR_SCHEMA_VERSION,
  BEHAVIOR_VECTOR_DEFAULT_MIN_SAMPLES,
  BEHAVIOR_ALERTS_RELPATH,
} from "./diagnostics/behavior_vector_monitor.js";
export type {
  BehaviorVector,
  BehaviorBaseline,
  BehaviorBaselineOptions,
  BehaviorAlert,
  BehaviorAlertKind,
  MonitorOptions,
  MonitorReport,
  GateEvidence,
} from "./diagnostics/behavior_vector_monitor.js";
export {
  screenForTaskSpecificContent,
  screenProposalsBeforeScoring,
  TASK_SPECIFIC_PATTERNS,
} from "./evolution/leakage_critic.js";
export type {
  LeakageScreenResult,
  LeakageScreenOptions,
  FlaggedProposal,
  PreScorerScreenResult,
} from "./evolution/leakage_critic.js";
export {
  estimateNoiseBand,
  aggregateRepeatMetrics,
  evaluateStabilityFloor,
  median,
  STABILITY_QUANTILE_DEFAULT,
} from "./sandbox/stability.js";
export type { StabilityStatus, StabilityVerdict } from "./sandbox/stability.js";
export { RrsiCostGate, calibrateCostBeta } from "./environment/cost-gate.js";
export type {
  CostCalibrationSample,
  CostBetaCalibration,
} from "./environment/cost-gate.js";

// v3.0 — Pattern Evolution
export { PatternMiner } from "./evolution/pattern_miner.js";
export { PatternMerger } from "./evolution/pattern_merger.js";
export { CrossProjectValidator } from "./evolution/pattern_cross_validator.js";
export { PatternLibrary } from "./evolution/pattern_library.js";
export {
  PATTERN_REVERIFY_NOTICE,
  patternVerification,
  isPromotable,
  HUMAN_CONFIRMATION_LAYERS,
} from "./evolution/pattern_library.js";

// v6.12 — SIM pre-registered prediction ledger
export {
  PREDICTIONS_RELPATH,
  recordPrediction,
  backfillPrediction,
  readPredictions,
  summarizePredictionEvidence,
  predictionGateActivation,
  evaluatePredictionPromotionGate,
} from "./evolution/prediction_ledger.js";
export type {
  PredictionRecord,
  PredictedRecord,
  BackfilledRecord,
  PredictionGateActivation,
  PredictionGateOutcome,
} from "./evolution/prediction_ledger.js";

// v6.13.0 — Mem-RSI SIM attempt ledger (claw-mem v7.11 triplet host face)
export {
  CARD_ATTEMPTS_RELPATH,
  recordCardAttempt,
  completeCardAttempt,
  readCardAttemptLedger,
  honestBackfillGate,
} from "./attempt-ledger.js";
export type {
  AttemptEvaluation,
  EvaluationRound,
  RecordedAttemptRecord,
  CompletedAttemptRecord,
  CardAttemptLedgerRecord,
  CompleteAttemptResult,
  HonestBackfillDecision,
} from "./attempt-ledger.js";
export type {
  AttemptSink,
  AttemptRecordOutcome,
  AttemptBackfillOutcome,
  AttemptStatsOutcome,
} from "./error-pattern-sink.js";
export type {
  PatternVerifyStatus,
  PatternVerifyResult,
  RecordVerificationInput,
  RecordVerificationResult,
} from "./evolution/pattern_library.js";
export {
  DEFAULT_VERIFICATION_POLICY,
  VERIFICATION_EVENTS_RELPATH,
  VERIFICATION_POLICY_VERSION,
  VERIFICATION_SCHEMA_VERSION,
  VerificationLedger,
  evaluateVerificationRecord,
  loadVerificationEvents,
  makeVerificationEvent,
  projectVerification,
} from "./evolution/verification_ledger.js";
export type {
  VerificationAction,
  VerificationAdviceSource,
  VerificationDecision,
  VerificationEvent,
  VerificationEventInput,
  VerificationEventKind,
  VerificationOutcome,
  VerificationProjectionOptions,
} from "./evolution/verification_ledger.js";
export {
  PATTERNS_RELPATH,
  patternStorePath,
  loadStoredPatterns,
  savePatternsAtomic,
} from "./evolution/pattern_store.js";
export { adaptRunLedgerEntry } from "./evolution/run_ledger_adapter.js";
export type { AdaptedRunTrajectory } from "./evolution/run_ledger_adapter.js";
export {
  mineExperienceCards,
  classifyFailureLayer,
  classifyFailureSignature,
  parseActor,
  EXPERIENCE_SIGNATURES,
  EXPERIENCE_LAYER_ORDER,
  EXPERIENCE_LAYER_ACTIVATION,
} from "./evolution/experience_miner.js";
export type {
  MineExperienceOptions,
  FailureSignature,
} from "./evolution/experience_miner.js";
export {
  buildReferenceInjection,
  verifyWithSandboxEvidence,
} from "./evolution/experience_context.js";
export type {
  ExperienceReference,
  SandboxVerifyStatus,
  SandboxVerifyResult,
} from "./evolution/experience_context.js";
export type {
  MinedPattern,
  MinedPatternType,
  PatternVerification,
  ExecutionTrajectory,
  ProjectResult,
  PatternLibraryConfig,
  FailureLayer,
  ActivationTiming,
  OriginRunRef,
  VerificationPolicy,
  VerificationRecord,
  VerificationLifecycleKind,
} from "./evolution/types.js";
