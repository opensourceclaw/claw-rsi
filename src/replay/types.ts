/**
 * claw-rsi v6.0.0-beta.1 — Replay substrate types (design §2.1/§3.1).
 *
 * Decision points are identified by an enum id (registry/annotation key) and
 * carry a discriminated-union choice payload (compile-time exhaustiveness,
 * JSON-stable for persistence). Annotation sources are evidence-strength
 * graded so the beta.2 evaluator can distinguish provenance; unobservable
 * points are modeled explicitly as marks with a mandatory reason — never
 * filled with defaults (design §2.2 discipline).
 */

import type { EvoAction, EvoRisk } from "../evolution/types.js";

export type DecisionPointId =
  | "proposal-selection"
  | "scoring-weights"
  | "verification-strength"
  | "rollback-threshold"
  | "batch-parallelism";

export type DecisionChoice =
  | { decisionPoint: "proposal-selection"; maxPerCycle: number }
  | {
      decisionPoint: "scoring-weights";
      effort: Record<EvoAction, number>;
      risk: Record<EvoRisk, number>;
      regressionPenalty: number;
    }
  | { decisionPoint: "verification-strength"; maxRiskAccepted: EvoRisk; crossValidation: boolean }
  | { decisionPoint: "rollback-threshold"; regressionThreshold: number }
  | { decisionPoint: "batch-parallelism"; concurrentBatches: number };

/** Evidence strength of an annotation (beta.2 evaluator input). */
export type AnnotationSource = "observed" | "derived" | "manual";

export interface DecisionAnnotation {
  decisionPoint: DecisionPointId;
  choice: DecisionChoice;
  /** observed = live strategy snapshot; derived = deterministic field derivation; manual = human backfill. */
  source: AnnotationSource;
  /** Provenance note: snapshot origin / fields used / backfill rationale. */
  evidence?: string;
}

/** Explicit "could not be annotated" marker — reason is mandatory, never blank. */
export interface UnannotatableMark {
  decisionPoint: DecisionPointId;
  reason: string;
}

export interface DecisionTrajectory {
  /** annotations ∪ unannotatable covers all five points, disjointly. */
  annotations: DecisionAnnotation[];
  unannotatable: UnannotatableMark[];
  /** Annotator identity + version, e.g. "replay-annotator/0.1.0". */
  annotatedBy: string;
  annotatedAt: number;
}

export const DECISION_POINT_ID_LIST: readonly DecisionPointId[] = [
  "proposal-selection",
  "scoring-weights",
  "verification-strength",
  "rollback-threshold",
  "batch-parallelism",
];

export function isDecisionPointId(value: unknown): value is DecisionPointId {
  return typeof value === "string" && (DECISION_POINT_ID_LIST as readonly string[]).includes(value);
}

const ANNOTATION_SOURCES: readonly AnnotationSource[] = ["observed", "derived", "manual"];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Structural guard for a choice payload: the union tag must be a known point
 * and the payload must match that point's shape. Malformed entries are ignored
 * by read paths (design §3.2) — never coerced, never guessed.
 */
export function isDecisionChoice(value: unknown): value is DecisionChoice {
  if (!isPlainObject(value)) return false;
  const point = value.decisionPoint;
  if (!isDecisionPointId(point)) return false;
  switch (point) {
    case "proposal-selection":
      return typeof value.maxPerCycle === "number";
    case "scoring-weights":
      return (
        isPlainObject(value.effort) &&
        isPlainObject(value.risk) &&
        typeof value.regressionPenalty === "number"
      );
    case "verification-strength":
      return (
        (value.maxRiskAccepted === "low" ||
          value.maxRiskAccepted === "medium" ||
          value.maxRiskAccepted === "high") &&
        typeof value.crossValidation === "boolean"
      );
    case "rollback-threshold":
      return typeof value.regressionThreshold === "number";
    case "batch-parallelism":
      return typeof value.concurrentBatches === "number";
  }
}

/** Structural guard for a persisted annotation entry (read-path safety). */
export function isDecisionAnnotation(value: unknown): value is DecisionAnnotation {
  if (!isPlainObject(value)) return false;
  if (!isDecisionPointId(value.decisionPoint)) return false;
  if (!isDecisionChoice(value.choice)) return false;
  if (value.choice.decisionPoint !== value.decisionPoint) return false;
  if (typeof value.source !== "string" || !ANNOTATION_SOURCES.includes(value.source as AnnotationSource)) {
    return false;
  }
  if (value.evidence !== undefined && typeof value.evidence !== "string") return false;
  return true;
}

/** Structural guard for a persisted unannotatable mark (reason must be non-empty). */
export function isUnannotatableMark(value: unknown): value is UnannotatableMark {
  if (!isPlainObject(value)) return false;
  if (!isDecisionPointId(value.decisionPoint)) return false;
  return typeof value.reason === "string" && value.reason.length > 0;
}
