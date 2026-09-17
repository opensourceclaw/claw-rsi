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
