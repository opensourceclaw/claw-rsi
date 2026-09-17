/**
 * claw-rsi v6.0.0-beta.1 — Decision-annotation coverage (design §4).
 *
 * Read-only over history: records already carrying a trajectory are classified
 * as-is; the rest are annotated IN MEMORY (never written back). Eligible set =
 * records with the minimal evaluable field face (proposalId + finalStatus);
 * malformed entries land in `skipped` and never enter the denominator.
 * coverage = annotated / (annotated + unannotatable), and 0/0 yields null —
 * no number is manufactured.
 */

import type { HistoryRecord } from "../history-store.js";
import { annotateRecord } from "./annotate.js";
import type { AnnotateOptions } from "./annotate.js";
import type { DecisionAnnotation, UnannotatableMark } from "./types.js";
import { isDecisionAnnotation, isUnannotatableMark } from "./types.js";

export interface CoverageRecordDetail {
  proposalId: string;
  status: "annotated" | "unannotatable";
  annotations: DecisionAnnotation[];
  unannotatable: UnannotatableMark[];
}

export interface ReplayCoverageReport {
  total: number;
  annotatable: number;
  annotated: number;
  unannotatable: number;
  coverage: number | null;
  /** Non-object / missing minimal-field entries — excluded from the denominator. */
  skipped: Array<{ index: number; reason: string }>;
  /** Malformed trajectory entries ignored on read (design §3.2). */
  warnings: string[];
  records: CoverageRecordDetail[];
}

function isMinimalRecord(value: unknown): value is HistoryRecord & { proposalId: string; finalStatus: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return typeof record.proposalId === "string" && typeof record.finalStatus === "string";
}

/**
 * Compute decision-annotation coverage over raw history records (e.g. the
 * parsed contents of `.devclaw/rsi-history.json`). Pure: the input records and
 * any backing file are never modified.
 */
export function computeReplayCoverage(
  records: readonly unknown[],
  opts: AnnotateOptions = {},
): ReplayCoverageReport {
  const skipped: Array<{ index: number; reason: string }> = [];
  const warnings: string[] = [];
  const details: CoverageRecordDetail[] = [];

  records.forEach((raw, index) => {
    if (!isMinimalRecord(raw)) {
      skipped.push({ index, reason: "missing minimal field face (proposalId + finalStatus)" });
      return;
    }
    const record = raw as HistoryRecord;
    const persisted = record.trajectory;
    let annotations: DecisionAnnotation[];
    let unannotatable: UnannotatableMark[];

    if (persisted !== undefined) {
      const rawAnnotations = Array.isArray(persisted.annotations) ? persisted.annotations : [];
      const rawMarks = Array.isArray(persisted.unannotatable) ? persisted.unannotatable : [];
      annotations = rawAnnotations.filter((entry) => {
        if (isDecisionAnnotation(entry)) return true;
        warnings.push(`record ${record.proposalId}: malformed annotation entry ignored`);
        return false;
      });
      unannotatable = rawMarks.filter((entry) => {
        if (isUnannotatableMark(entry)) return true;
        warnings.push(`record ${record.proposalId}: malformed unannotatable mark ignored`);
        return false;
      });
      if (annotations.length === 0) {
        // Persisted trajectory carries no usable annotation — fall back to the
        // in-memory annotator so the record still gets explicit marks.
        const fresh = annotateRecord(record, opts);
        annotations = fresh.annotations;
        unannotatable = fresh.unannotatable;
      }
    } else {
      const fresh = annotateRecord(record, opts);
      annotations = fresh.annotations;
      unannotatable = fresh.unannotatable;
    }

    details.push({
      proposalId: record.proposalId,
      status: annotations.length > 0 ? "annotated" : "unannotatable",
      annotations,
      unannotatable,
    });
  });

  const annotated = details.filter((d) => d.status === "annotated").length;
  const unannotatable = details.filter((d) => d.status === "unannotatable").length;
  const annotatable = annotated + unannotatable;

  return {
    total: records.length,
    annotatable,
    annotated,
    unannotatable,
    coverage: annotatable > 0 ? annotated / annotatable : null,
    skipped,
    warnings,
    records: details,
  };
}
