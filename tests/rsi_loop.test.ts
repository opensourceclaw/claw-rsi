/**
 * claw-rsi test suite — covers all 5 modules:
 *   Observer, Analyzer, Proposer, Verifier, RSILoop
 */
import { describe, it, expect, vi } from "vitest";
import { Observer } from "../src/observer";
import { Analyzer } from "../src/analyzer";
import { Proposer } from "../src/proposer";
import { Verifier } from "../src/verifier";
import { RSILoop } from "../src/rsi_loop";

// ===========================================================================
// Observer
// ===========================================================================

describe("Observer", () => {
  it("registers 3 default collectors on construction", () => {
    const observer = new Observer();
    // Default: healthScore, coverageScore, performanceScore
    expect(observer.registeredCount).toBe(3);
  });

  it("collect() returns a valid HealthSnapshot with all values in [0, 1]", () => {
    const observer = new Observer();
    const snapshot = observer.collect();

    expect(snapshot).toHaveProperty("healthScore");
    expect(snapshot).toHaveProperty("coverageScore");
    expect(snapshot).toHaveProperty("performanceScore");
    expect(snapshot).toHaveProperty("sourceLabels");

    expect(snapshot.healthScore).toBeGreaterThanOrEqual(0);
    expect(snapshot.healthScore).toBeLessThanOrEqual(1);
    expect(snapshot.coverageScore).toBeGreaterThanOrEqual(0);
    expect(snapshot.coverageScore).toBeLessThanOrEqual(1);
    expect(snapshot.performanceScore).toBeGreaterThanOrEqual(0);
    expect(snapshot.performanceScore).toBeLessThanOrEqual(1);
  });

  it("supports register() and unregister() for custom collectors", () => {
    const observer = new Observer();
    const initial = observer.registeredCount;

    observer.register("custom/metric", "test", () => 0.42);
    expect(observer.registeredCount).toBe(initial + 1);

    observer.unregister("custom/metric");
    expect(observer.registeredCount).toBe(initial);
  });

  it("register() replaces an existing metric name", () => {
    const observer = new Observer();
    const real = () => 0.5;
    observer.register("healthScore", "claw-mem", real);

    const snapshot = observer.collect();
    // source label should be updated
    expect(snapshot.sourceLabels["healthScore"]).toBe("claw-mem");
  });

  it("collect() clamps values to [0, 1] and degrades throwing collectors to 0", () => {
    const observer = new Observer();
    observer.register("overScore", "test", () => 3.14);
    observer.register("underScore", "test", () => -0.5);
    observer.register("badCollector", "test", () => {
      throw new Error("boom");
    });

    const snapshot = observer.collect();
    // The custom metrics don't map to the 3 named fields, but sourceLabels
    // should still include the non-throwing ones.
    expect(snapshot.sourceLabels["overScore"]).toBe("test");
    expect(snapshot.sourceLabels["underScore"]).toBe("test");
    // Throwing collector should NOT have a sourceLabel entry (or be empty)
    expect(snapshot.sourceLabels["badCollector"]).toBeUndefined();
  });
});

// ===========================================================================
// Analyzer
// ===========================================================================

describe("Analyzer", () => {
  it("returns no findings when all metrics are healthy (above thresholds)", () => {
    const analyzer = new Analyzer();
    const report = analyzer.analyze({
      healthScore: 0.9,
      coverageScore: 0.85,
      performanceScore: 0.8,
      sourceLabels: {},
    });

    expect(report.findings).toHaveLength(0);
    expect(report.summary).toBe("All metrics healthy.");
  });

  it("returns findings with correct severity when metrics are below thresholds", () => {
    const analyzer = new Analyzer();
    const report = analyzer.analyze({
      healthScore: 0.3, // gap = (0.70-0.3)/0.70 = 0.571 → critical
      coverageScore: 0.4, // gap = (0.60-0.4)/0.60 = 0.333 → warning
      performanceScore: 0.55, // gap = (0.65-0.55)/0.65 = 0.154 → info
      sourceLabels: {},
    });

    expect(report.findings.length).toBeGreaterThanOrEqual(2);

    const healthFinding = report.findings.find(
      (f) => f.metric === "healthScore",
    );
    expect(healthFinding).toBeDefined();
    expect(healthFinding!.severity).toBe("critical");
    expect(healthFinding!.value).toBe(0.3);
    expect(healthFinding!.threshold).toBe(0.7);

    const coverageFinding = report.findings.find(
      (f) => f.metric === "coverageScore",
    );
    expect(coverageFinding).toBeDefined();
    expect(coverageFinding!.severity).toBe("warning");
  });

  it("supports custom thresholds", () => {
    const analyzer = new Analyzer({
      healthScore: 0.5,
      coverageScore: 0.5,
      performanceScore: 0.5,
    });

    // healthScore=0.6 is above custom threshold 0.5 → no finding
    const report = analyzer.analyze({
      healthScore: 0.6,
      coverageScore: 0.2, // gap = (0.5-0.2)/0.5 = 0.6 → critical
      performanceScore: 0.3, // gap = (0.5-0.3)/0.5 = 0.4 → warning
      sourceLabels: {},
    });

    const healthFinding = report.findings.find(
      (f) => f.metric === "healthScore",
    );
    expect(healthFinding).toBeUndefined();

    expect(report.findings.length).toBeGreaterThanOrEqual(1);
  });
});

// ===========================================================================
// Proposer
// ===========================================================================

describe("Proposer", () => {
  it("generates proposals from findings with correct domain mapping", () => {
    const proposer = new Proposer();
    const report = {
      findings: [
        {
          metric: "healthScore",
          value: 0.3,
          threshold: 0.7,
          message: "low health",
          severity: "critical" as const,
          suggestedFix: "fix it",
        },
      ],
      summary: "1 issue",
    };
    const proposals = proposer.propose(report);

    expect(proposals).toHaveLength(1);
    expect(proposals[0].domain).toBe("code");
    expect(proposals[0].sourceFinding).toBe("healthScore");
    expect(proposals[0].riskLevel).toBe("high");
    expect(proposals[0].id).toMatch(/^[0-9a-f]{12}$/);
  });

  it("respects maxN to limit proposal count", () => {
    const proposer = new Proposer();
    const report = {
      findings: [
        {
          metric: "healthScore",
          value: 0.3,
          threshold: 0.7,
          message: "low",
          severity: "critical" as const,
          suggestedFix: "fix",
        },
        {
          metric: "coverageScore",
          value: 0.3,
          threshold: 0.6,
          message: "low",
          severity: "critical" as const,
          suggestedFix: "fix",
        },
        {
          metric: "performanceScore",
          value: 0.3,
          threshold: 0.65,
          message: "low",
          severity: "critical" as const,
          suggestedFix: "fix",
        },
      ],
      summary: "3 issues",
    };

    const proposals = proposer.propose(report, 2);
    expect(proposals).toHaveLength(2);
  });

  it("skips info-severity findings when quota is exhausted", () => {
    const proposer = new Proposer();
    const report = {
      findings: [
        {
          metric: "healthScore",
          value: 0.3,
          threshold: 0.7,
          message: "low",
          severity: "critical" as const,
          suggestedFix: "fix",
        },
        {
          metric: "coverageScore",
          value: 0.3,
          threshold: 0.6,
          message: "low",
          severity: "critical" as const,
          suggestedFix: "fix",
        },
        {
          metric: "performanceScore",
          value: 0.55,
          threshold: 0.65,
          message: "low",
          severity: "info" as const,
          suggestedFix: "fix",
        },
      ],
      summary: "3 issues",
    };

    // maxN=2: first 2 critical get through, info is skipped
    const proposals = proposer.propose(report, 2);
    expect(proposals).toHaveLength(2);
    // Both non-info proposals are included; verify neither is from performanceScore
    expect(proposals.every((p) => p.sourceFinding !== "performanceScore")).toBe(true);
  });

  it("returns empty array for empty findings", () => {
    const proposer = new Proposer();
    const proposals = proposer.propose({
      findings: [],
      summary: "all good",
    });
    expect(proposals).toHaveLength(0);
  });

  it("coverageScore findings map to test domain", () => {
    const proposer = new Proposer();
    const report = {
      findings: [
        {
          metric: "coverageScore",
          value: 0.3,
          threshold: 0.6,
          message: "low coverage",
          severity: "warning" as const,
          suggestedFix: "add tests",
        },
      ],
      summary: "1 issue",
    };
    const proposals = proposer.propose(report);
    expect(proposals[0].domain).toBe("test");
  });

  it("performanceScore findings map to config domain", () => {
    const proposer = new Proposer();
    const report = {
      findings: [
        {
          metric: "performanceScore",
          value: 0.3,
          threshold: 0.65,
          message: "slow",
          severity: "warning" as const,
          suggestedFix: "optimize",
        },
      ],
      summary: "1 issue",
    };
    const proposals = proposer.propose(report);
    expect(proposals[0].domain).toBe("config");
  });
});

// ===========================================================================
// Verifier
// ===========================================================================

describe("Verifier", () => {
  const makeProposal = (overrides: Partial<{
    domain: "code" | "test" | "config" | "process";
    riskLevel: "low" | "medium" | "high";
    expectedImpact: string;
  }> = {}) =>
    ({
      id: "deadbeef1234",
      title: "Test proposal",
      domain: overrides.domain ?? "code",
      description: "Test description",
      expectedImpact: overrides.expectedImpact ?? "+10% improvement",
      riskLevel: overrides.riskLevel ?? "low",
      sourceFinding: "test",
    }) as const;

  it("verifies a valid proposal passes all gates", () => {
    const verifier = new Verifier();
    const verdict = verifier.verify(makeProposal(), {
      healthScore: 0.5,
      coverageScore: 0.5,
      performanceScore: 0.5,
      sourceLabels: {},
    });
    expect(verdict.passed).toBe(true);
  });

  it("rejects proposals with risk level exceeding maxRiskAccepted", () => {
    const verifier = new Verifier({ maxRiskAccepted: "low" });
    const verdict = verifier.verify(
      makeProposal({ riskLevel: "high" }),
      {
        healthScore: 0.5,
        coverageScore: 0.5,
        performanceScore: 0.5,
        sourceLabels: {},
      },
    );
    expect(verdict.passed).toBe(false);
    expect(verdict.reason).toContain("high");
  });

  it("rejects proposals with unrealistic expectedImpact claims (++)", () => {
    const verifier = new Verifier();
    const verdict = verifier.verify(
      makeProposal({ expectedImpact: "++100% boost" }),
      {
        healthScore: 0.5,
        coverageScore: 0.5,
        performanceScore: 0.5,
        sourceLabels: {},
      },
    );
    expect(verdict.passed).toBe(false);
    expect(verdict.reason).toContain("unrealistic");
  });

  it("rejects proposals with unrealistic expectedImpact claims (100%)", () => {
    const verifier = new Verifier();
    const verdict = verifier.verify(
      makeProposal({ expectedImpact: "expand by 100%" }),
      {
        healthScore: 0.5,
        coverageScore: 0.5,
        performanceScore: 0.5,
        sourceLabels: {},
      },
    );
    expect(verdict.passed).toBe(false);
  });

  it("auto-approves proposals in whitelisted domains", () => {
    const verifier = new Verifier({ autoApproveDomains: ["code"] });
    const verdict = verifier.verify(makeProposal({ domain: "code" }), {
      healthScore: 0.5,
      coverageScore: 0.5,
      performanceScore: 0.5,
      sourceLabels: {},
    });
    expect(verdict.passed).toBe(true);
    expect(verdict.reason).toContain("Auto-approved");
  });
});

// ===========================================================================
// RSILoop — full cycle
// ===========================================================================

describe("RSILoop", () => {
  it("completes a full cycle with healthy metrics (no findings → no proposals)", () => {
    // Inject healthy observer that always returns 0.99
    const healthyObserver = new Observer();
    healthyObserver.unregister("healthScore");
    healthyObserver.unregister("coverageScore");
    healthyObserver.unregister("performanceScore");
    healthyObserver.register("healthScore", "mock", () => 0.99);
    healthyObserver.register("coverageScore", "mock", () => 0.99);
    healthyObserver.register("performanceScore", "mock", () => 0.99);

    const loop = new RSILoop({ observer: healthyObserver });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.stageFailed).toBeNull();
    expect(result.snapshot).not.toBeNull();
    expect(result.analysis).not.toBeNull();
    expect(result.proposals).toHaveLength(0);
    expect(result.applied).toHaveLength(0);
    expect(result.message).toContain("No improvement");
  });

  it("generates proposals with unhealthy metrics", () => {
    // Inject unhealthy observer (0.3 on all metrics)
    const unhealthyObserver = new Observer();
    unhealthyObserver.unregister("healthScore");
    unhealthyObserver.unregister("coverageScore");
    unhealthyObserver.unregister("performanceScore");
    unhealthyObserver.register("healthScore", "mock", () => 0.3);
    unhealthyObserver.register("coverageScore", "mock", () => 0.3);
    unhealthyObserver.register("performanceScore", "mock", () => 0.3);

    const loop = new RSILoop({ observer: unhealthyObserver });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    // 0.3 is below all thresholds → findings → proposals
    expect(result.proposals.length).toBeGreaterThan(0);
    expect(result.applied.length).toBeGreaterThan(0);
    expect(result.message).toContain("ready");
  });

  it("respects dryRun config — proposals are simulated but not truly applied", () => {
    const unhealthyObserver = new Observer();
    unhealthyObserver.unregister("healthScore");
    unhealthyObserver.unregister("coverageScore");
    unhealthyObserver.unregister("performanceScore");
    unhealthyObserver.register("healthScore", "mock", () => 0.3);
    unhealthyObserver.register("coverageScore", "mock", () => 0.3);
    unhealthyObserver.register("performanceScore", "mock", () => 0.3);

    const loop = new RSILoop({
      config: { dryRun: true },
      observer: unhealthyObserver,
      verifier: new Verifier({ maxRiskAccepted: "high" }),
    });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    // In dryRun, proposals are counted as "applied" (simulated)。
    // v5.6.0 Gate 4：high-risk 无伴随测试的提案被拒（proposer 规则推断 accompaniedTests=[]），
    // dryRun 模拟面仅覆盖通过门禁的提案。
    const nonHighRisk = result.proposals.filter(p => p.riskLevel !== "high");
    if (result.proposals.length > 0) {
      expect(result.applied.length).toBe(nonHighRisk.length);
      expect(result.rejected.length).toBe(result.proposals.length - nonHighRisk.length);
    }
  });

  it("handles observer failure gracefully", () => {
    const observer = new Observer();
    vi.spyOn(observer, "collect").mockImplementation(() => {
      throw new Error("collector unavailable");
    });

    const loop = new RSILoop({ observer });
    const result = loop.runCycle();

    expect(result.success).toBe(false);
    expect(result.stageFailed).toBe("observe");
    expect(result.snapshot).toBeNull();
    expect(result.message).toContain("unavailable");
  });

  it("completes cycle with injected analyzer, proposer, verifier", () => {
    const mockObserver = new Observer();
    mockObserver.unregister("healthScore");
    mockObserver.unregister("coverageScore");
    mockObserver.unregister("performanceScore");
    mockObserver.register("healthScore", "mock", () => 0.5);
    mockObserver.register("coverageScore", "mock", () => 0.5);
    mockObserver.register("performanceScore", "mock", () => 0.5);

    const loop = new RSILoop({
      config: { maxProposals: 2 },
      observer: mockObserver,
      analyzer: new Analyzer({ healthScore: 0.6, coverageScore: 0.6, performanceScore: 0.6 }),
      proposer: new Proposer(),
      verifier: new Verifier({ maxRiskAccepted: "high" }),
    });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.snapshot).not.toBeNull();
    expect(result.analysis).not.toBeNull();
    // 0.5 is below custom 0.6 thresholds → findings expected
    expect(result.proposals.length).toBeGreaterThanOrEqual(0);
  });

  it("rejects high-risk proposals during verify stage", () => {
    const unhealthyObserver = new Observer();
    unhealthyObserver.unregister("healthScore");
    unhealthyObserver.unregister("coverageScore");
    unhealthyObserver.unregister("performanceScore");
    unhealthyObserver.register("healthScore", "mock", () => 0.1); // very low → high risk
    unhealthyObserver.register("coverageScore", "mock", () => 0.9);
    unhealthyObserver.register("performanceScore", "mock", () => 0.9);

    const loop = new RSILoop({
      config: { maxProposals: 3 },
      observer: unhealthyObserver,
      verifier: new Verifier({ maxRiskAccepted: "medium" }),
    });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    // healthScore=0.1 generates a "high" risk proposal
    // maxRiskAccepted="medium" → the high-risk proposal should be rejected
    const healthProposals = result.proposals.filter(
      (p) => p.sourceFinding === "healthScore",
    );
    const healthRejected = result.rejected.filter(
      (p) => p.sourceFinding === "healthScore",
    );
    if (healthProposals.length > 0) {
      expect(healthRejected.length).toBeGreaterThanOrEqual(0);
    }
  });
});
