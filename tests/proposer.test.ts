import { describe, it, expect } from "vitest";
import { Proposer } from "../src/proposer";
import { createProposal } from "../src/proposer";
import {
  assertVariantDisjointness,
  assertVariantOrSingleApproach,
} from "../src/proposer";
import type { ImprovementProposal } from "../src/proposer";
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

// ===========================================================================
// v6.12.0 M1 — Variant Proposal（多变体强制）
// ===========================================================================

describe("v6.12 M1 — variant proposal", () => {
  const findingReport = (metric: string) => ({
    findings: [
      {
        metric,
        value: 0.3,
        threshold: 0.7,
        message: "below",
        severity: "critical",
        suggestedFix: "fix",
      },
    ],
    summary: "s",
  });

  const first = (metric: string): ImprovementProposal =>
    new Proposer().propose(findingReport(metric) as never)[0];

  it("M1-1: a normal finding yields >= 2 variants with distinct approaches", () => {
    for (const metric of ["healthScore", "coverageScore", "performanceScore"]) {
      const p = first(metric);
      const variants = p.variants ?? [];
      expect(variants.length).toBeGreaterThanOrEqual(2);
      const approaches = variants.map((v) => v.approach);
      expect(new Set(approaches).size).toBe(approaches.length);
      expect(p.singleApproach).toBeUndefined();
      for (const v of variants) {
        expect(v.id).toMatch(/^[0-9a-f]{12}$/);
        expect(v.rationale.trim().length).toBeGreaterThan(0);
        expect(v.spec).toContain(v.approach);
        expect(v.spec).toContain(metric);
      }
    }
  });

  it("M1-1b: variant ids are unique within a proposal", () => {
    const variants = first("healthScore").variants ?? [];
    expect(new Set(variants.map((v) => v.id)).size).toBe(variants.length);
  });

  it("M1-2: duplicate approaches fail the disjointness self-check", () => {
    const p = first("healthScore");
    const [a, b] = p.variants ?? [];
    const dup: ImprovementProposal = {
      ...p,
      variants: [a, { ...b, approach: a.approach }],
    };
    expect(() => assertVariantDisjointness(dup)).toThrow(/mutually exclusive/);
  });

  it("M1-3: a single-path finding declares singleApproach with a rationale", () => {
    const p = first("someOtherMetric");
    expect(p.variants ?? []).toHaveLength(0);
    expect((p.singleApproach?.rationale ?? "").trim().length).toBeGreaterThan(0);
  });

  it("M1-4: variants and singleApproach together are illegal", () => {
    const p = first("healthScore");
    expect(() =>
      assertVariantOrSingleApproach({ ...p, singleApproach: { rationale: "x" } }),
    ).toThrow(/not both/);
  });

  it("M1-4b: a single variant is illegal (the floor is two)", () => {
    const p = first("healthScore");
    expect(() =>
      assertVariantOrSingleApproach({ ...p, variants: [(p.variants ?? [])[0]] }),
    ).toThrow(/at least 2/);
  });

  it("M1-4c: createProposal rejects illegal combinations at the single exit", () => {
    const base = {
      title: "t",
      domain: "code" as const,
      description: "d",
      expectedImpact: "+1%",
      riskLevel: "low" as const,
      sourceFinding: "healthScore",
      regressionDeclaration: {
        touchedBehaviors: ["healthScore"],
        potentialRegressions: [],
        accompaniedTests: [],
      },
    };
    const v1 = { id: "a1b2c3d4e5f6", approach: "x", rationale: "r", spec: "s" };
    const v2 = { id: "b1b2c3d4e5f6", approach: "y", rationale: "r", spec: "s" };
    expect(() =>
      createProposal({ ...base, variants: [v1, v2], singleApproach: { rationale: "x" } }),
    ).toThrow(/not both/);
    expect(() =>
      createProposal({ ...base, variants: [v1, { ...v1, id: "c1b2c3d4e5f6" }] }),
    ).toThrow(/mutually exclusive/);
  });

  it("M1-6: legacy construction points stay valid without M1 fields", () => {
    const p = createProposal({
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
    });
    expect(p.variants).toBeUndefined();
    expect(p.singleApproach).toBeUndefined();
    expect(p.id).toMatch(/^[0-9a-f]{12}$/);
  });
});
