/** claw-rsi v6.0.0-beta.1 — Replay Substrate module barrel (design §5). */

export type {
  DecisionPointId,
  DecisionChoice,
  AnnotationSource,
  DecisionAnnotation,
  UnannotatableMark,
  DecisionTrajectory,
} from "./types.js";
export {
  DECISION_POINT_ID_LIST,
  isDecisionPointId,
  isDecisionChoice,
  isDecisionAnnotation,
  isUnannotatableMark,
} from "./types.js";
export type { DecisionPointDescriptor } from "./decision-points.js";
export { DECISION_POINTS, getDecisionPoint } from "./decision-points.js";
export type { DerivationRule, AnnotateOptions } from "./annotate.js";
export { annotateRecord, REPLAY_ANNOTATOR_ID, UNOBSERVED_REASONS } from "./annotate.js";
export type { ReplayCoverageReport, CoverageRecordDetail } from "./coverage.js";
export { computeReplayCoverage } from "./coverage.js";
export { runCoverageCli } from "./coverage-cli.js";
export type {
  ReplayCandidate,
  ReplayEvaluatorInput,
  CandidateScore,
  CostCaliber,
  ReplayEvaluationReport,
} from "./evaluator.js";
export {
  evaluateReplay,
  REPLAY_BETA_COST_DEFAULT,
  REPLAY_BETA_THROUGHPUT_DEFAULT,
  NON_REPLAYABLE_DECISION_POINTS,
  HOST_TOKENS_CALIBER_NOTE,
} from "./evaluator.js";
export type { ReplayInputOptions, ReplayInputs } from "./evaluator-io.js";
export { loadReplayInputs, HISTORY_RELPATH } from "./evaluator-io.js";
// v6.5.0 — repeatable-evaluation baseline harness (δ calibration)
export type {
  CalibrationSource,
  CalibrationInput,
  CalibrationResult,
  SpreadStat,
} from "./calibrator.js";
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
} from "./calibrator.js";
export type {
  CalibrationRecord,
  CalibrationRecordSource,
  ResolvedCalibration,
  RunCalibrationOptions,
  RunCalibrationResult,
} from "./calibration-ledger.js";
export {
  CALIBRATION_RELPATH,
  loadCalibrationRecords,
  appendCalibrationRecord,
  resolveCalibrationDelta,
  runCalibration,
} from "./calibration-ledger.js";
export type { AppliedScore, AcceptanceNoiseFloorInput } from "./acceptance-score.js";
export { aggregateAppliedScore, evaluateAcceptanceNoiseFloor } from "./acceptance-score.js";
