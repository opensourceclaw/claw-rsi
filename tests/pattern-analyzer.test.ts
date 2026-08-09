/**
 * claw-rsi v5.3.0 — PatternAnalyzer tests
 */

import { describe, it, expect } from "vitest";
import { PatternAnalyzer } from "../src/pattern-analyzer.js";

function makeRecord(id: string, overrides: any = {}): any {
  return {
    proposalId: id, title: `P ${id}`, targetModule: "mem", action: "tune", risk: "low",
    finalStatus: "applied", effect: { effect: "improved", delta: { a: 0.1 } }, recordedAt: Date.now(), ...overrides,
  };
}

describe("PatternAnalyzer", () => {
  it("empty history returns empty array", () => {
    const analyzer = new PatternAnalyzer([]);
    expect(analyzer.analyze()).toEqual([]);
  });

  it("detects action effectiveness", () => {
    const records = [
      makeRecord("p1", { action: "tune", effect: { effect: "improved" } }),
      makeRecord("p2", { action: "tune", effect: { effect: "improved" } }),
      makeRecord("p3", { action: "replace", effect: { effect: "regressed" } }),
    ];
    const pa = new PatternAnalyzer(records);
    const insights = pa.analyzeActionEffectiveness();
    const tuneInsight = insights.find(i => i.data.action === "tune");
    expect(tuneInsight).toBeDefined();
    expect(tuneInsight!.data.rate).toBeGreaterThan(0.6);
  });

  it("detects module hotspots", () => {
    const records = [
      makeRecord("p1", { targetModule: "harness", effect: { effect: "regressed" } }),
      makeRecord("p2", { targetModule: "harness", effect: { effect: "regressed" } }),
      makeRecord("p3", { targetModule: "mem", effect: { effect: "improved" } }),
    ];
    const pa = new PatternAnalyzer(records);
    const hotspots = pa.analyzeModuleHotspots();
    expect(hotspots.length).toBeGreaterThan(0);
  });

  it("detects recurring issues", () => {
    const records = [
      makeRecord("p1", { targetModule: "mem", action: "replace", effect: { effect: "regressed" } }),
      makeRecord("p2", { targetModule: "mem", action: "replace", effect: { effect: "regressed" } }),
    ];
    const pa = new PatternAnalyzer(records);
    const issues = pa.analyzeRecurringIssues();
    expect(issues.length).toBe(1);
    expect(issues[0].data.module).toBe("mem");
  });

  it("detects category correlations", () => {
    const records = Array(4).fill(null).map((_, i) =>
      makeRecord(`p${i}`, { targetModule: "cog", action: "add", risk: "low", effect: { effect: "improved" } })
    );
    const pa = new PatternAnalyzer(records);
    const insights = pa.analyzeCategoryCorrelations();
    expect(insights.length).toBeGreaterThan(0);
  });

  it("single record works", () => {
    const pa = new PatternAnalyzer([makeRecord("p1")]);
    expect(Array.isArray(pa.analyze())).toBe(true);
  });
});
