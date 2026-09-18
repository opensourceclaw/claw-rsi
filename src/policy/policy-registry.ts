/**
 * claw-rsi v6.0.0-rc.1 — Policy canonicalization + content addressing (design §3.1/§3.3).
 *
 * A policy = the five DecisionChoice values. The canonical serialization fixes
 * point order (DECISION_POINT_ID_LIST) and per-point key order, so equal
 * strategies produce byte-equal strings and therefore equal `π:<hash>` ids —
 * sequence numbers are display-order only, never an identity (design §3.1 ban).
 */

import { createHash } from "node:crypto";
import { DECISION_POINT_ID_LIST, isDecisionChoice } from "../replay/types.js";
import type { DecisionChoice, DecisionPointId } from "../replay/types.js";
import { getDecisionPoint } from "../replay/decision-points.js";
import type { PolicyChoiceSet, PolicyVersionRecord } from "./policy-types.js";

function num(value: number): number {
  if (!Number.isFinite(value)) throw new RangeError(`policy choice contains a non-finite number: ${value}`);
  return value === 0 ? 0 : value; // normalize -0
}

/** Per-point canonical object with fixed key insertion order (point-discriminated). */
function canonicalChoiceObject(choice: DecisionChoice): Record<string, unknown> {
  switch (choice.decisionPoint) {
    case "proposal-selection":
      return { decisionPoint: choice.decisionPoint, maxPerCycle: num(choice.maxPerCycle) };
    case "scoring-weights": {
      const effort: Record<string, number> = {};
      for (const key of ["tune", "add", "remove", "replace", "disable"] as const) {
        effort[key] = num((choice.effort as Record<string, number>)[key] ?? Number.NaN);
      }
      const risk: Record<string, number> = {};
      for (const key of ["low", "medium", "high"] as const) {
        risk[key] = num((choice.risk as Record<string, number>)[key] ?? Number.NaN);
      }
      return {
        decisionPoint: choice.decisionPoint,
        effort,
        risk,
        regressionPenalty: num(choice.regressionPenalty),
      };
    }
    case "verification-strength":
      return {
        decisionPoint: choice.decisionPoint,
        maxRiskAccepted: choice.maxRiskAccepted,
        crossValidation: choice.crossValidation,
      };
    case "rollback-threshold":
      return { decisionPoint: choice.decisionPoint, regressionThreshold: num(choice.regressionThreshold) };
    case "batch-parallelism":
      return { decisionPoint: choice.decisionPoint, concurrentBatches: num(choice.concurrentBatches) };
  }
}

export type PolicyValidation = { ok: true } | { ok: false; reason: string };

/** Exactly one valid choice per decision point; unknown/duplicate/missing points fail. */
export function validatePolicyChoices(choices: readonly DecisionChoice[]): PolicyValidation {
  // B7 (Edith STOP 2026-09-18): container-level entry guard — a non-iterable
  // choice set (null / number / plain object, e.g. from untyped callers) must
  // reject via #1, never throw (gate contract: verdict, not exception).
  if (!Array.isArray(choices)) return { ok: false, reason: "choice set is not an array" };
  const seen = new Set<DecisionPointId>();
  for (const choice of choices) {
    if (!isDecisionChoice(choice)) return { ok: false, reason: "choice fails isDecisionChoice (shape/point mismatch)" };
    if (seen.has(choice.decisionPoint)) return { ok: false, reason: `duplicate decision point: ${choice.decisionPoint}` };
    seen.add(choice.decisionPoint);
  }
  for (const point of DECISION_POINT_ID_LIST) {
    if (!seen.has(point)) return { ok: false, reason: `missing decision point: ${point}` };
  }
  return { ok: true };
}

/** Canonical string of a complete policy (order-independent input, byte-stable output). */
export function canonicalPolicyString(choices: readonly DecisionChoice[]): string {
  const byPoint = new Map<DecisionPointId, DecisionChoice>();
  for (const choice of choices) byPoint.set(choice.decisionPoint, choice);
  const ordered = DECISION_POINT_ID_LIST.map((point) => {
    const choice = byPoint.get(point);
    if (!choice) throw new RangeError(`policy is missing decision point: ${point}`);
    return canonicalChoiceObject(choice);
  });
  return JSON.stringify(ordered);
}

/** Canonical per-point strings — used for point-by-point diffs (gate + report). */
export function choiceStringsByPoint(choices: readonly DecisionChoice[]): Map<DecisionPointId, string> {
  const out = new Map<DecisionPointId, string>();
  for (const choice of choices) out.set(choice.decisionPoint, JSON.stringify(canonicalChoiceObject(choice)));
  return out;
}

/** Content-addressed id: π:<sha256 first 16 hex> (design §3.1; collision negligible at local lineage scale). */
export function policyIdOf(choices: readonly DecisionChoice[]): string {
  return `π:${createHash("sha256").update(canonicalPolicyString(choices)).digest("hex").slice(0, 16)}`;
}

/**
 * π⁰ — the initial strategy, anchored to DECISION_POINTS defaults (design §3.3:
 * never hand-written; the anchor test asserts deep equality with defaultChoice()×5).
 */
export function initialPolicy(now: number): PolicyVersionRecord {
  const choices = DECISION_POINT_ID_LIST.map((point) => getDecisionPoint(point).defaultChoice());
  return {
    id: policyIdOf(choices),
    choices,
    parentId: null,
    derivedFrom: "initial-default",
    createdAt: now,
    status: "adopted",
    gate: null,
    evidence: null,
    baseline: null,
  };
}
