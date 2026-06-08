/**
 * claw-rsi — Recursive Self-Improvement loop for OpenClaw agents.
 *
 * Public API exports.
 */

export { Observer, HealthSnapshot, MetricCollector } from "./observer";
export { Analyzer, AnalysisReport, Finding, Severity } from "./analyzer";
export { Proposer, ImprovementProposal, ProposalDomain } from "./proposer";
export { Verifier, Verdict } from "./verifier";
export { RSILoop, RSIConfig, RSICycleResult, CycleStage } from "./rsi_loop";
export {
  createMemCollectors,
  memHitRateCollector,
  coverageScoreCollector,
  performanceScoreCollector,
  memHealthScoreCollector,
} from "./mem_collectors";

// v1.0 — claw-cog bridge
export {
  createCogCollectors,
  cogConfidenceCollector,
  cogCalibrationCollector,
  cogTemporalCollector,
} from "./cog_collectors";

// v1.0 — claw-rl bridge
export {
  createRlCollectors,
  rlTrainingProgressCollector,
  rlRewardWeightCollector,
} from "./rl_collectors";

// v1.0 — Cortex modules
export { FailureAggregator } from "./cortex/failure_aggregator";
export type { FailureSignal, AggregatedFailure, AggregationReport, FailureTrend } from "./cortex/failure_aggregator";
export { ImprovementScorer } from "./cortex/improvement_scorer";
export type { ModuleMetrics, ModuleScore, ImprovementReport, TrendDirection } from "./cortex/improvement_scorer";

// v1.1 — Neoclaw Bridge
export { NeoclawBridge } from "./cortex/neoclaw_bridge";
export type { TypedFailureSignal, FailureSeverityLevel } from "./cortex/types";

// v2.0 — Evolution (Auto-Fix Engine)
export { ProposalGenerator } from "./evolution/proposal_generator";
export type { ProposalGeneratorConfig } from "./evolution/proposal_generator";
export { ProposalValidator } from "./evolution/proposal_validator";
export type { ValidatorConfig } from "./evolution/proposal_validator";
export { AutoRollback } from "./evolution/auto_rollback";
export type { RollbackConfig, BaselineStore } from "./evolution/auto_rollback";
export { AuditLineage } from "./evolution/audit_lineage";
export type {
  EvoProposal,
  EvoTarget,
  EvoAction,
  EvoRisk,
  GateResult,
  ValidationResult,
  RollbackState,
  AuditEntry,
  EvolveReport,
} from "./evolution/types";

// v3.0 — Pattern Evolution
export { PatternMiner } from "./evolution/pattern_miner";
export { PatternMerger } from "./evolution/pattern_merger";
export { CrossProjectValidator } from "./evolution/pattern_cross_validator";
export { PatternLibrary } from "./evolution/pattern_library";
export type {
  MinedPattern,
  MinedPatternType,
  ExecutionTrajectory,
  ProjectResult,
  PatternLibraryConfig,
} from "./evolution/types";
