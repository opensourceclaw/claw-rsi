/**
 * claw-rsi v6.0.0-beta.1 — decision-point registry tests (design §2.2).
 * Locks the five points and their default choices verbatim against the
 * existing implementation constants (drift alarm).
 */

import { describe, it, expect } from "vitest";
import { DECISION_POINTS, getDecisionPoint } from "../../src/replay/decision-points.js";
import { DECISION_POINT_ID_LIST } from "../../src/replay/types.js";

describe("DECISION_POINTS registry", () => {
  it("contains exactly the five roadmap points, in canonical order", () => {
    expect(DECISION_POINTS.map((p) => p.id)).toEqual([...DECISION_POINT_ID_LIST]);
    expect(DECISION_POINTS).toHaveLength(5);
  });

  it("every descriptor documents its domain and cites a constant source", () => {
    for (const point of DECISION_POINTS) {
      expect(point.description.length).toBeGreaterThan(0);
      expect(point.valueDomain.length).toBeGreaterThan(0);
      expect(point.defaultValueSource).toMatch(/\.ts:\d+/);
    }
  });

  it("default choices match the existing constants verbatim", () => {
    expect(getDecisionPoint("proposal-selection").defaultChoice()).toEqual({
      decisionPoint: "proposal-selection",
      maxPerCycle: 3, // rsi_loop.ts:145 / proposer.ts:104
    });
    expect(getDecisionPoint("scoring-weights").defaultChoice()).toEqual({
      decisionPoint: "scoring-weights",
      effort: { tune: 0.9, add: 0.6, remove: 0.5, replace: 0.3, disable: 0.7 }, // proposal-scorer.ts:17
      risk: { low: 0.9, medium: 0.5, high: 0.2 }, // proposal-scorer.ts:25
      regressionPenalty: 0.5, // proposal-scorer.ts:36
    });
    expect(getDecisionPoint("verification-strength").defaultChoice()).toEqual({
      decisionPoint: "verification-strength",
      maxRiskAccepted: "medium", // verifier.ts:50
      crossValidation: false, // CrossProjectValidator not wired into the verify path
    });
    expect(getDecisionPoint("rollback-threshold").defaultChoice()).toEqual({
      decisionPoint: "rollback-threshold",
      regressionThreshold: 0.05, // auto_rollback.ts:59
    });
    expect(getDecisionPoint("batch-parallelism").defaultChoice()).toEqual({
      decisionPoint: "batch-parallelism",
      concurrentBatches: 1, // sequential loops only (rsi_loop.ts:229/304/323)
    });
  });

  it("defaultChoice returns fresh instances (no shared mutable state)", () => {
    const point = getDecisionPoint("scoring-weights");
    const first = point.defaultChoice() as { effort: Record<string, number> };
    first.effort.tune = 999;
    expect((point.defaultChoice() as { effort: Record<string, number> }).effort.tune).toBe(0.9);
  });

  it("getDecisionPoint throws for unknown ids", () => {
    expect(() => getDecisionPoint("nope" as never)).toThrow("unknown decision point");
  });
});
