import { describe, it, expect } from "vitest";
import { Proposer } from "../src/proposer";
import { createProposal } from "../src/proposer";
import { Observer } from "../src/observer";
import { Analyzer } from "../src/analyzer";

describe("Proposer", () => {
  it("generates proposals from analysis", () => {
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposer = new Proposer();
    const proposals = proposer.propose(report);
    expect(Array.isArray(proposals)).toBe(true);
  });

  it("proposals have required structure", () => {
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposals = new Proposer().propose(report);
    if (proposals.length > 0) {
      expect(proposals[0].id).toBeDefined();
      expect(proposals[0].title).toBeDefined();
      expect(proposals[0].domain).toBeDefined();
      expect(proposals[0].regressionDeclaration).toBeDefined(); // v5.6.0 必填
    }
  });
});

// ===========================================================================
// v5.6.0 — RegressionDeclaration / createProposal 工厂 / 规则推断
// ===========================================================================

describe("createProposal (v5.6.0)", () => {
  const base = {
    title: "t",
    domain: "test" as const,
    description: "d",
    expectedImpact: "+10%",
    riskLevel: "low" as const,
    sourceFinding: "coverageScore",
    regressionDeclaration: {
      touchedBehaviors: ["cov"],
      potentialRegressions: [],
      accompaniedTests: ["cov.test"],
    },
  };

  it("builds a full proposal with generated id and passed-through fields", () => {
    const p = createProposal(base);
    expect(p.id).toMatch(/^[0-9a-f]{12}$/);
    expect(p.title).toBe("t");
    expect(p.regressionDeclaration).toEqual(base.regressionDeclaration);
  });

  it("generates distinct ids per call", () => {
    expect(createProposal(base).id).not.toBe(createProposal(base).id);
  });
});

describe("proposal declarations from findings (v5.6.0 rule inference)", () => {
  const report = (metric: string, value: number, severity: "critical" | "warning" | "info") => ({
    findings: [{
      metric,
      value,
      threshold: 0.7,
      message: "below",
      severity,
      suggestedFix: "fix",
    }],
    summary: "s",
  });

  const first = (metric: string, value: number, severity: "critical" | "warning" | "info" = "critical") =>
    new Proposer().propose(report(metric, value, severity) as never)[0];

  it("healthScore (code domain) touches metric + core-module placeholder", () => {
    const p = first("healthScore", 0.3);
    expect(p.domain).toBe("code");
    expect(p.regressionDeclaration.touchedBehaviors).toEqual(["healthScore", "core-module"]);
    // 规则式初版：无法断言潜在回归点与测试 → 显式空数组
    expect(p.regressionDeclaration.potentialRegressions).toEqual([]);
    expect(p.regressionDeclaration.accompaniedTests).toEqual([]);
  });

  it("coverageScore (test domain) touches metric only", () => {
    const p = first("coverageScore", 0.3);
    expect(p.domain).toBe("test");
    expect(p.regressionDeclaration.touchedBehaviors).toEqual(["coverageScore"]);
  });

  it("performanceScore (config domain) touches metric only", () => {
    const p = first("performanceScore", 0.3);
    expect(p.domain).toBe("config");
    expect(p.regressionDeclaration.touchedBehaviors).toEqual(["performanceScore"]);
  });

  it("unknown metric (process domain) touches metric only", () => {
    const p = first("someOtherMetric", 0.3);
    expect(p.domain).toBe("process");
    expect(p.regressionDeclaration.touchedBehaviors).toEqual(["someOtherMetric"]);
  });
});
