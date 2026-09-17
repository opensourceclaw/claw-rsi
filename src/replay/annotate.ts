/**
 * claw-rsi v6.0.0-beta.1 — Decision-trajectory annotator (design §2.3/§3.2).
 *
 * Per-record, per-point evaluation: keep existing annotations/marks (never
 * overwrite), then apply derivation rules, then mark the remainder with a
 * mandatory reason. Points are independent — no cross-point inference. The
 * annotator NEVER writes defaults into annotations.
 *
 * The v0.1 PRODUCTION derivation-rule set is EMPTY BY DESIGN, not a TODO:
 * none of the five strategy values is deterministically recoverable from the
 * v5.3.0 HistoryRecord field face (design §2.3 — e.g. "high risk rejected" is
 * consistent with, but no proof of, the default risk gate). The DerivationRule
 * injection point exists so beta.2+ can add rules once richer fields (e.g.
 * QueueEntry.score) are persisted, and so tests can exercise the derived path.
 */

import type { HistoryRecord } from "../history-store.js";
import type { DecisionAnnotation, DecisionPointId, DecisionTrajectory, UnannotatableMark } from "./types.js";
import type { DecisionChoice } from "./types.js";
import { DECISION_POINT_ID_LIST, isDecisionAnnotation, isUnannotatableMark } from "./types.js";

export const REPLAY_ANNOTATOR_ID = "replay-annotator/0.1.0";

/** Why each point is unobservable on the v5.3.0 schema (per-point observation gap). */
export const UNOBSERVED_REASONS: Record<DecisionPointId, string> = {
  "proposal-selection": "cycle batch config not persisted in HistoryRecord (v5.3.0 schema)",
  "scoring-weights": "scoring weights not persisted for this record (v5.3.0 schema)",
  "verification-strength": "gate config not persisted for this record (v5.3.0 schema)",
  "rollback-threshold": "rollback threshold not persisted for this record (v5.3.0 schema)",
  "batch-parallelism": "concurrency config not persisted for this record (v5.3.0 schema)",
};

/**
 * Deterministic field derivation for one decision point. Return null when the
 * record's own persisted fields do NOT imply the strategy value — never guess.
 */
export interface DerivationRule {
  decisionPoint: DecisionPointId;
  derive(record: HistoryRecord): { choice: DecisionChoice; evidence: string } | null;
}

export interface AnnotateOptions {
  /** v0.1 production default = [] (see module note). Injectable for tests / beta.2+. */
  rules?: readonly DerivationRule[];
  annotatorId?: string;
  now?: () => number;
}

function existingAnnotations(record: HistoryRecord): DecisionAnnotation[] {
  const raw = record.trajectory?.annotations;
  if (!Array.isArray(raw)) return [];
  return raw.filter((entry) => isDecisionAnnotation(entry));
}

function existingMarks(record: HistoryRecord): UnannotatableMark[] {
  const raw = record.trajectory?.unannotatable;
  if (!Array.isArray(raw)) return [];
  return raw.filter((entry) => isUnannotatableMark(entry));
}

/**
 * Annotate one record in memory (never persists — stored history stays
 * read-only, design §3.2). The returned trajectory covers all five points:
 * annotations ∪ unannotatable is disjoint and complete.
 */
export function annotateRecord(record: HistoryRecord, opts: AnnotateOptions = {}): DecisionTrajectory {
  const rules = opts.rules ?? [];
  const kept = existingAnnotations(record);
  const keptPoints = new Set(kept.map((a) => a.decisionPoint));
  const priorMarks = new Map(existingMarks(record).map((m) => [m.decisionPoint, m]));

  const annotations: DecisionAnnotation[] = [...kept];
  const unannotatable: UnannotatableMark[] = [];

  for (const point of DECISION_POINT_ID_LIST) {
    if (keptPoints.has(point)) continue; // existing annotation wins; never overwritten

    const derived = rules
      .filter((rule) => rule.decisionPoint === point)
      .map((rule) => rule.derive(record))
      .find((result) => result !== null);
    if (derived) {
      annotations.push({
        decisionPoint: point,
        choice: derived.choice,
        source: "derived",
        evidence: derived.evidence,
      });
      continue;
    }

    const prior = priorMarks.get(point);
    unannotatable.push({
      decisionPoint: point,
      reason: prior?.reason ?? UNOBSERVED_REASONS[point],
    });
  }

  return {
    annotations,
    unannotatable,
    annotatedBy: opts.annotatorId ?? REPLAY_ANNOTATOR_ID,
    annotatedAt: (opts.now ?? Date.now)(),
  };
}
