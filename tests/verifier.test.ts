import { describe, it, expect, vi } from "vitest";
import { Verifier } from "../src/verifier";
import { Observer } from "../src/observer";
import { Analyzer } from "../src/analyzer";
import { Proposer, createProposal } from "../src/proposer";
import type { ImprovementProposal } from "../src/proposer";

describe("Verifier", () => {
  it("verifies proposals", () => {
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposals = new Proposer().propose(report);
    const verifier = new Verifier();
    for (const p of proposals) {
      const v = verifier.verify(p, snap);
      expect(v.passed !== undefined).toBe(true);
      expect(v.reason).toBeDefined();
    }
  });

  it("verdicts have consistent structure", () => {
    const verifier = new Verifier();
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposals = new Proposer().propose(report);
    if (proposals.length > 0) {
      const v = verifier.verify(proposals[0]);
      expect(typeof v.passed).toBe("boolean");
      expect(typeof v.reason).toBe("string");
    }
  });
});

// ===========================================================================
// v5.6.0 — Gate 4 Regression gate（high risk 无伴随测试 → 拒；位在 auto-approve 前）
// ===========================================================================

describe("Verifier Gate 4 — regression gate (v5.6.0)", () => {
  const SNAP = { healthScore: 0.5, coverageScore: 0.5, performanceScore: 0.5, sourceLabels: {} };

  const mk = (overrides: Partial<{
    riskLevel: "low" | "medium" | "high";
    domain: "config" | "code" | "test" | "process";
    touchedBehaviors: string[];
    accompaniedTests: string[];
    potentialRegressions: string[];
  }> = {}) =>
    createProposal({
      title: "t",
      domain: overrides.domain ?? "code",
      description: "d",
      expectedImpact: "+10%",
      riskLevel: overrides.riskLevel ?? "low",
      sourceFinding: "coverageScore",
      regressionDeclaration: {
        touchedBehaviors: overrides.touchedBehaviors ?? ["m"],
        potentialRegressions: overrides.potentialRegressions ?? [],
        accompaniedTests: overrides.accompaniedTests ?? [],
      },
    });

  const verify = (p: ImprovementProposal) => new Verifier({ maxRiskAccepted: "high" }).verify(p, SNAP as never);

  it("passes high-risk with non-empty touchedBehaviors and tests", () => {
    const v = verify(mk({ riskLevel: "high", touchedBehaviors: ["m"], accompaniedTests: ["t1"] }));
    expect(v.passed).toBe(true);
  });

  it("rejects high-risk with tests absent (accompaniedTests empty)", () => {
    const v = verify(mk({ riskLevel: "high", touchedBehaviors: ["m"], accompaniedTests: [] }));
    expect(v.passed).toBe(false);
    expect(v.reason).toContain("High-risk proposal must be accompanied by regression tests");
    expect(v.details).toEqual({ gate: "regression" });
  });

  it("rejects high-risk with empty touchedBehaviors — zero-touch declaration is not exempt", () => {
    const v = verify(mk({ riskLevel: "high", touchedBehaviors: [], accompaniedTests: [] }));
    expect(v.passed).toBe(false);
    expect(v.details).toEqual({ gate: "regression" });
  });

  it("passes high-risk with empty touchedBehaviors but tests present (tests evidence stands)", () => {
    const v = verify(mk({ riskLevel: "high", touchedBehaviors: [], accompaniedTests: ["t1"] }));
    expect(v.passed).toBe(true);
  });

  it("passes medium/low regardless of declaration content", () => {
    expect(verify(mk({ riskLevel: "medium", touchedBehaviors: [], accompaniedTests: [] })).passed).toBe(true);
    expect(verify(mk({ riskLevel: "low", touchedBehaviors: [], accompaniedTests: [] })).passed).toBe(true);
  });

  it("auto-approve cannot bypass the regression gate (gate order)", () => {
    // whitelisted domain + high-risk + no tests → Gate 4 rejects BEFORE auto-approve
    const verifier = new Verifier({ autoApproveDomains: ["config"], maxRiskAccepted: "high" });
    const v = verifier.verify(
      mk({ riskLevel: "high", domain: "config", touchedBehaviors: ["m"], accompaniedTests: [] }),
      SNAP as never,
    );
    expect(v.passed).toBe(false);
    expect(v.details).toEqual({ gate: "regression" });

    // 同域低风险 → 通过回归门 → auto-approve
    const v2 = verifier.verify(
      mk({ riskLevel: "low", domain: "config" }),
      SNAP as never,
    );
    expect(v2.passed).toBe(true);
    expect(v2.reason).toContain("Auto-approved");
  });

  describe("runtime defense — missing declaration (JSON direct injection)", () => {
    const withoutDeclaration = (risk: "low" | "medium" | "high") => ({
      id: "deadbeef1234",
      title: "t",
      domain: "code",
      description: "d",
      expectedImpact: "+10%",
      riskLevel: risk,
      sourceFinding: "x",
      // no regressionDeclaration key — 绕过类型必填的运行时注入
    }) as unknown as ImprovementProposal;

    it("rejects high-risk without declaration (treated as empty declaration)", () => {
      const v = verify(withoutDeclaration("high"));
      expect(v.passed).toBe(false);
      expect(v.details).toEqual({ gate: "regression" });
      expect(v.reason).toContain("missing regressionDeclaration");
    });

    it("passes low-risk without declaration with warn (degradation, not exception)", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const v = verify(withoutDeclaration("low"));
        expect(v.passed).toBe(true);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("missing regressionDeclaration"));
      } finally {
        warnSpy.mockRestore();
      }
    });
  });
});
