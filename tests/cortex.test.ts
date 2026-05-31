// claw-rsi v1.0 — Cortex module test suite
import { describe, it, expect } from "vitest";
import { FailureAggregator, type FailureSignal } from "../src/cortex/failure_aggregator";
import type { TypedFailureSignal } from "../src/cortex/types";
import { ImprovementScorer, type ModuleMetrics } from "../src/cortex/improvement_scorer";

// ===========================================================================
// FailureAggregator
// ===========================================================================

describe("FailureAggregator", () => {
  it("aggregates failure signals by type with frequency ranking", () => {
    const agg = new FailureAggregator();
    const signals: FailureSignal[] = [
      { type: "timeout", count: 5, trend: "up", severity: "high" },
      { type: "timeout", count: 3, trend: "up", severity: "high" },
      { type: "memory_leak", count: 2, trend: "stable", severity: "medium" },
      { type: "validation_error", count: 1, trend: "down", severity: "low" },
    ];

    const report = agg.aggregate(signals);
    expect(report.totalTypes).toBe(3);
    expect(report.totalOccurrences).toBe(11);
    expect(report.failures[0].type).toBe("timeout");
    expect(report.failures[0].totalCount).toBe(8);
    expect(report.failures[0].rank).toBe(1);
  });

  it("sorts failures by total count descending", () => {
    const agg = new FailureAggregator();
    const signals: FailureSignal[] = [
      { type: "a", count: 1, trend: "stable" },
      { type: "b", count: 10, trend: "stable" },
      { type: "c", count: 5, trend: "stable" },
    ];

    const report = agg.aggregate(signals);
    expect(report.failures[0].type).toBe("b");
    expect(report.failures[1].type).toBe("c");
    expect(report.failures[2].type).toBe("a");
  });

  it("tiebreak uses severity when counts equal", () => {
    const agg = new FailureAggregator();
    const signals: FailureSignal[] = [
      { type: "low_sev", count: 5, trend: "stable", severity: "low" },
      { type: "high_sev", count: 5, trend: "stable", severity: "critical" },
    ];

    const report = agg.aggregate(signals);
    expect(report.failures[0].type).toBe("high_sev");
  });

  it("detects trending-up failures in topIssues", () => {
    const agg = new FailureAggregator();
    const signals: FailureSignal[] = [
      { type: "timeout", count: 8, trend: "up", severity: "high" },
      { type: "hanging", count: 3, trend: "stable", severity: "medium" },
    ];

    const report = agg.aggregate(signals);
    expect(report.trendingUp).toBe(1);
    expect(report.topIssues.some((i) => i.includes("timeout"))).toBe(true);
  });

  it("critical severity failures appear in topIssues", () => {
    const agg = new FailureAggregator();
    const signals: FailureSignal[] = [
      { type: "crash", count: 1, trend: "stable", severity: "critical" },
    ];

    const report = agg.aggregate(signals);
    expect(report.topIssues.length).toBeGreaterThan(0);
    expect(report.topIssues[0]).toContain("crash");
  });

  it("handles empty signals gracefully", () => {
    const agg = new FailureAggregator();
    const report = agg.aggregate([]);
    expect(report.totalTypes).toBe(0);
    expect(report.totalOccurrences).toBe(0);
    expect(report.topIssues).toHaveLength(0);
  });

  it("merges two reports correctly", () => {
    const agg = new FailureAggregator();
    const reportA = agg.aggregate([
      { type: "x", count: 3, trend: "up" },
    ]);
    const reportB = agg.aggregate([
      { type: "x", count: 2, trend: "down" },
    ]);
    const merged = agg.merge(reportA, reportB);
    expect(merged.totalOccurrences).toBe(5);
    expect(merged.totalTypes).toBe(1);
  });

  it("computes predominant trend across sessions", () => {
    const agg = new FailureAggregator();
    const signals: FailureSignal[] = [
      { type: "err", count: 1, trend: "up" },
      { type: "err", count: 1, trend: "up" },
      { type: "err", count: 1, trend: "down" },
    ];

    const report = agg.aggregate(signals);
    expect(report.failures[0].trend).toBe("up");
  });
});

// ===========================================================================
// FailureAggregator.aggregateTyped (v1.1 — TypedFailureSignal)
// ===========================================================================

describe("FailureAggregator.aggregateTyped", () => {
  it("groups typed failure signals by type and counts occurrences", () => {
    const agg = new FailureAggregator();
    const now = Date.now();
    const signals: TypedFailureSignal[] = [
      { type: "timeout", severity: "high", source: "neoclaw", timestamp: now - 1000 },
      { type: "timeout", severity: "medium", source: "neoclaw", timestamp: now - 2000 },
      { type: "network", severity: "low", source: "neoclaw", timestamp: now - 3000 },
    ];

    const report = agg.aggregateTyped(signals);
    expect(report.totalTypes).toBe(2);
    expect(report.totalOccurrences).toBe(3);
    expect(report.failures[0].type).toBe("timeout");
    expect(report.failures[0].totalCount).toBe(2);
    expect(report.failures[1].type).toBe("network");
    expect(report.failures[1].totalCount).toBe(1);
  });

  it("takes max severity across typed events within the same type", () => {
    const agg = new FailureAggregator();
    const now = Date.now();
    const signals: TypedFailureSignal[] = [
      { type: "crash", severity: "low", source: "neoclaw", timestamp: now },
      { type: "crash", severity: "critical", source: "neoclaw", timestamp: now + 1 },
    ];

    const report = agg.aggregateTyped(signals);
    expect(report.failures).toHaveLength(1);
    expect(report.failures[0].maxSeverity).toBe("critical");
  });

  it("detects upward trend from timestamp distribution", () => {
    const agg = new FailureAggregator();
    const now = Date.now();
    // 3 recent events + 1 old event → newer half dominates → "up"
    const signals: TypedFailureSignal[] = [
      { type: "timeout", severity: "high", source: "neoclaw", timestamp: now },
      { type: "timeout", severity: "high", source: "neoclaw", timestamp: now + 1 },
      { type: "timeout", severity: "high", source: "neoclaw", timestamp: now + 2 },
      { type: "timeout", severity: "high", source: "neoclaw", timestamp: now - 10000 },
    ];

    const report = agg.aggregateTyped(signals);
    expect(report.failures).toHaveLength(1);
    expect(report.failures[0].trend).toBe("up");
  });

  it("handles empty typed signals gracefully", () => {
    const agg = new FailureAggregator();
    const report = agg.aggregateTyped([]);
    expect(report.totalTypes).toBe(0);
    expect(report.totalOccurrences).toBe(0);
    expect(report.failures).toHaveLength(0);
    expect(report.topIssues).toHaveLength(0);
  });
});

// ===========================================================================
// ImprovementScorer
// ===========================================================================

describe("ImprovementScorer", () => {
  it("scores per-module improvement potential", () => {
    const scorer = new ImprovementScorer();
    const modules: ModuleMetrics[] = [
      { module: "mem", metrics: { healthScore: 0.3, coverageScore: 0.2, performanceScore: 0.5 } },
      { module: "cog", metrics: { cogConfidence: 0.8, cogCalibration: 0.9 } },
    ];

    const report = scorer.score(modules);
    expect(report.modules.length).toBe(2);
    // mem has lower scores → higher improvement potential
    expect(report.modules[0].module).toBe("mem");
    expect(report.modules[0].improvementPotential).toBeGreaterThan(
      report.modules[1].improvementPotential,
    );
  });

  it("trend detection: declining metrics get higher priority", () => {
    const scorer = new ImprovementScorer();
    const modules: ModuleMetrics[] = [
      {
        module: "declining_mod",
        metrics: { rlTrainingProgress: 0.4 },
        previousMetrics: { rlTrainingProgress: 0.7 },
      },
      {
        module: "improving_mod",
        metrics: { rlTrainingProgress: 0.4 },
        previousMetrics: { rlTrainingProgress: 0.1 },
      },
    ];

    const report = scorer.score(modules);
    // declining_mod should rank first despite same current score
    expect(report.modules[0].module).toBe("declining_mod");
  });

  it("generates recommendations from worst metrics", () => {
    const scorer = new ImprovementScorer();
    const modules: ModuleMetrics[] = [
      { module: "mem", metrics: { healthScore: 0.3 } },
    ];

    const report = scorer.score(modules);
    expect(report.recommendations.length).toBeGreaterThan(0);
    expect(report.recommendations[0]).toContain("mem");
    expect(report.recommendations[0]).toContain("healthScore");
  });

  it("computes overall potential across modules", () => {
    const scorer = new ImprovementScorer();
    const modules: ModuleMetrics[] = [
      { module: "mem", metrics: { healthScore: 0.5, coverageScore: 0.5 } },
      { module: "cog", metrics: { cogConfidence: 0.5 } },
    ];

    const report = scorer.score(modules);
    expect(report.overallPotential).toBeGreaterThan(0);
    expect(report.overallPotential).toBeLessThanOrEqual(1);
  });

  it("quickScore returns simple potential from flat metrics", () => {
    const scorer = new ImprovementScorer();
    const result = scorer.quickScore({ a: 0.5, b: 0.7 });
    expect(result.potential).toBeGreaterThan(0);
    expect(result.trend).toBe("unknown");
  });

  it("priority rank is assigned 1-based", () => {
    const scorer = new ImprovementScorer();
    const modules: ModuleMetrics[] = [
      { module: "a", metrics: { x: 0.3 } },
      { module: "b", metrics: { x: 0.8 } },
    ];

    const report = scorer.score(modules);
    expect(report.modules[0].priority).toBe(1);
    expect(report.modules[1].priority).toBe(2);
  });
});
