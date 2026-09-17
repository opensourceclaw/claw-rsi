/**
 * claw-rsi v6.0.0-beta.1 — annotator tests (design §2.3/§3.2).
 * Covers: three states, point independence, never-overwrite, derived-via-rule,
 * never-prefill-default, and idempotency.
 */

import { describe, it, expect } from "vitest";
import { annotateRecord, REPLAY_ANNOTATOR_ID, UNOBSERVED_REASONS } from "../../src/replay/annotate.js";
import type { DerivationRule } from "../../src/replay/annotate.js";
import { DECISION_POINT_ID_LIST } from "../../src/replay/types.js";
import type { HistoryRecord } from "../../src/history-store.js";

function makeRecord(overrides: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    proposalId: "p-legacy",
    title: "Improve system health score",
    targetModule: "mem",
    action: "tune",
    risk: "high",
    finalStatus: "rejected",
    effect: null,
    addedToQueueAt: 1786246713733,
    appliedAt: null,
    verifiedAt: null,
    recordedAt: 1786246713733,
    ...overrides,
  };
}

describe("annotateRecord", () => {
  it("marks all five points unannotatable (with reasons) for a legacy record", () => {
    const trajectory = annotateRecord(makeRecord(), { now: () => 111 });

    expect(trajectory.annotations).toEqual([]);
    expect(trajectory.unannotatable.map((m) => m.decisionPoint)).toEqual([...DECISION_POINT_ID_LIST]);
    for (const mark of trajectory.unannotatable) {
      expect(mark.reason).toBe(UNOBSERVED_REASONS[mark.decisionPoint]);
      expect(mark.reason.length).toBeGreaterThan(0);
    }
    expect(trajectory.annotatedBy).toBe(REPLAY_ANNOTATOR_ID);
    expect(trajectory.annotatedAt).toBe(111);
  });

  it("annotations ∪ unannotatable covers all five points disjointly", () => {
    const trajectory = annotateRecord(makeRecord());
    const covered = [...trajectory.annotations, ...trajectory.unannotatable].map((e) => e.decisionPoint);
    expect(new Set(covered).size).toBe(5);
    expect(covered.sort()).toEqual([...DECISION_POINT_ID_LIST].sort());
  });

  it("preserves existing annotations verbatim and marks only the remaining points", () => {
    const existing = {
      annotations: [
        {
          decisionPoint: "proposal-selection" as const,
          choice: { decisionPoint: "proposal-selection" as const, maxPerCycle: 3 },
          source: "observed" as const,
          evidence: "rsi_loop config snapshot",
        },
      ],
      unannotatable: [],
      annotatedBy: "loop/1.0.0",
      annotatedAt: 42,
    };
    const trajectory = annotateRecord(makeRecord({ trajectory: existing }));

    expect(trajectory.annotations).toEqual(existing.annotations);
    expect(trajectory.annotations[0].source).toBe("observed");
    expect(trajectory.unannotatable).toHaveLength(4);
    expect(trajectory.unannotatable.map((m) => m.decisionPoint)).not.toContain("proposal-selection");
  });

  it("keeps a prior mark's own reason instead of the default one", () => {
    const trajectory = annotateRecord(
      makeRecord({
        trajectory: {
          annotations: [],
          unannotatable: [{ decisionPoint: "scoring-weights", reason: "custom prior gap note" }],
          annotatedBy: "prior/0.0.1",
          annotatedAt: 1,
        },
      }),
    );
    const mark = trajectory.unannotatable.find((m) => m.decisionPoint === "scoring-weights");
    expect(mark?.reason).toBe("custom prior gap note");
  });

  it("applies injected derivation rules (derived source + evidence)", () => {
    const rule: DerivationRule = {
      decisionPoint: "batch-parallelism",
      derive: () => ({
        choice: { decisionPoint: "batch-parallelism", concurrentBatches: 1 },
        evidence: "sequential loop structure observed",
      }),
    };
    const trajectory = annotateRecord(makeRecord(), { rules: [rule] });

    expect(trajectory.annotations).toEqual([
      {
        decisionPoint: "batch-parallelism",
        choice: { decisionPoint: "batch-parallelism", concurrentBatches: 1 },
        source: "derived",
        evidence: "sequential loop structure observed",
      },
    ]);
    expect(trajectory.unannotatable).toHaveLength(4);
  });

  it("never prefills defaults: a null-returning rule yields a mark, not the default choice", () => {
    const nullRule: DerivationRule = { decisionPoint: "rollback-threshold", derive: () => null };
    const trajectory = annotateRecord(makeRecord(), { rules: [nullRule] });

    expect(trajectory.annotations).toEqual([]);
    expect(trajectory.unannotatable.map((m) => m.decisionPoint)).toContain("rollback-threshold");
  });

  it("is idempotent: re-annotating its own output keeps annotations and marks stable", () => {
    const first = annotateRecord(makeRecord(), { now: () => 1 });
    const second = annotateRecord(makeRecord({ trajectory: first }), { now: () => 2 });
    expect(second.annotations).toEqual(first.annotations);
    expect(second.unannotatable).toEqual(first.unannotatable);
  });

  it("point independence: an existing annotation for one point never constrains another", () => {
    const rule: DerivationRule = {
      decisionPoint: "rollback-threshold",
      derive: () => ({
        choice: { decisionPoint: "rollback-threshold", regressionThreshold: 0.05 },
        evidence: "test rule",
      }),
    };
    const trajectory = annotateRecord(
      makeRecord({
        trajectory: {
          annotations: [
            {
              decisionPoint: "verification-strength",
              choice: { decisionPoint: "verification-strength", maxRiskAccepted: "medium", crossValidation: false },
              source: "manual",
            },
          ],
          unannotatable: [],
          annotatedBy: "human",
          annotatedAt: 7,
        },
      }),
      { rules: [rule] },
    );
    expect(trajectory.annotations).toHaveLength(2);
    expect(trajectory.unannotatable).toHaveLength(3);
  });
});
