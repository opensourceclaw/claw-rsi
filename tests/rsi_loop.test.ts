import { describe, it, expect, vi } from "vitest";
import { RSILoop } from "../src/rsi_loop";
import { Observer, HealthSnapshot } from "../src/observer";
import { Analyzer } from "../src/analyzer";
import { Proposer, ImprovementProposal } from "../src/proposer";
import { Verifier } from "../src/verifier";

// ---------------------------------------------------------------------------
// Helper: creates a snapshot with deterministic values
// ---------------------------------------------------------------------------

function fixedSnapshot(
  health = 0.95,
  coverage = 0.85,
  performance = 0.80,
): HealthSnapshot {
  return {
    healthScore: health,
    coverageScore: coverage,
    performanceScore: performance,
    sourceLabels: {
      healthScore: "system",
      coverageScore: "system",
      performanceScore: "system",
    },
  };
}

// ===========================================================================
// 1. RSILoop — Construction & config
// ===========================================================================

describe("RSILoop", () => {
  it("constructs with default config when no options given", () => {
    const loop = new RSILoop();
    expect(loop.config).toBeDefined();
    expect(loop.config.dryRun).toBe(false);
    expect(loop.config.autoApply).toBe(false);
    expect(loop.config.maxProposals).toBe(3);
  });

  it("accepts custom config via constructor", () => {
    const loop = new RSILoop({
      config: { dryRun: true, autoApply: true, maxProposals: 5 },
    });
    expect(loop.config.dryRun).toBe(true);
    expect(loop.config.autoApply).toBe(true);
    expect(loop.config.maxProposals).toBe(5);
  });

  it("accepts custom sub-components via constructor", () => {
    const observer = new Observer();
    const analyzer = new Analyzer();
    const proposer = new Proposer();
    const verifier = new Verifier();
    const loop = new RSILoop({ observer, analyzer, proposer, verifier });
    expect(loop).toBeInstanceOf(RSILoop);
  });

  // -----------------------------------------------------------------------
  // Full cycle — happy path
  // -----------------------------------------------------------------------

  it("runs a full observe->analyze->propose->verify cycle and returns success", () => {
    const loop = new RSILoop();
    const result = loop.runCycle();
    expect(result.success).toBe(true);
    expect(result.snapshot).not.toBeNull();
    expect(result.analysis).not.toBeNull();
    expect(Array.isArray(result.proposals)).toBe(true);
    expect(Array.isArray(result.applied)).toBe(true);
    expect(Array.isArray(result.rejected)).toBe(true);
  });

  it("returns no proposals when all metrics are healthy", () => {
    // Use a thin observer that always produces healthy scores.
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register(
      "healthScore",
      "system",
      () => 0.95,
    );
    observer.register(
      "coverageScore",
      "system",
      () => 0.90,
    );
    observer.register(
      "performanceScore",
      "system",
      () => 0.95,
    );

    const loop = new RSILoop({ observer });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.proposals).toHaveLength(0);
    expect(result.applied).toHaveLength(0);
    expect(result.rejected).toHaveLength(0);
    expect(result.message).toContain("No improvement proposals");
  });

  // -----------------------------------------------------------------------
  // Cycle with observed issues
  // -----------------------------------------------------------------------

  it("generates proposals when metrics are below threshold and verifies them", () => {
    // Inject a snapshot with poor health to force analysis findings.
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "system", () => 0.30);
    observer.register("coverageScore", "system", () => 0.99);
    observer.register("performanceScore", "system", () => 0.99);

    // Use a verifier that accepts high risk so the proposal isn't rejected.
    const verifier = new Verifier({ maxRiskAccepted: "high" });
    const loop = new RSILoop({ observer, verifier });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.proposals.length).toBeGreaterThanOrEqual(1);
    expect(result.applied.length).toBeGreaterThanOrEqual(1);
    expect(result.snapshot!.healthScore).toBe(0.30);
    expect(result.analysis!.findings.length).toBeGreaterThanOrEqual(1);
    // healthScore = 0.30 vs threshold 0.70 -> gap > 50% -> critical
    const healthFinding = result.analysis!.findings.find(
      (f) => f.metric === "healthScore",
    );
    expect(healthFinding).toBeDefined();
    expect(healthFinding!.severity).toBe("critical");
  });

  // -----------------------------------------------------------------------
  // Dry run mode
  // -----------------------------------------------------------------------

  it("dryRun=true does not apply proposals (counts them as ready)", () => {
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "system", () => 0.30);
    observer.register("coverageScore", "system", () => 0.99);
    observer.register("performanceScore", "system", () => 0.99);

    // Accept high risk so proposals pass verification but are not applied due to dry-run.
    const verifier = new Verifier({ maxRiskAccepted: "high" });
    const loop = new RSILoop({ config: { dryRun: true }, observer, verifier });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.proposals.length).toBeGreaterThanOrEqual(1);
    // In dry-run mode proposals are "applied" (marked as ready to apply)
    // but the _apply() method is never called.
    expect(result.applied.length).toBe(result.proposals.length);
    expect(result.rejected.length).toBe(0);
  });

  // -----------------------------------------------------------------------
  // Component failure at different stages
  // -----------------------------------------------------------------------

  it("fails gracefully when observer throws at the module level", () => {
    // Simulate an observer whose collect() itself throws (not just a collector).
    const observer = new Observer();
    observer.collect = vi.fn(() => {
      throw new Error("observer crashed");
    });

    const loop = new RSILoop({ observer });
    const result = loop.runCycle();
    expect(result.success).toBe(false);
    expect(result.stageFailed).toBe("observe");
  });

  it("observer gracefully handles individual collector failures", () => {
    // When a single collector throws, the observer should handle it and
    // return 0 for the failed metric without throwing.
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "failing", () => {
      throw new Error("collector crashed");
    });
    observer.register("coverageScore", "system", () => 0.90);
    observer.register("performanceScore", "system", () => 0.90);

    const snapshot = observer.collect();
    expect(snapshot.healthScore).toBe(0);
    expect(snapshot.coverageScore).toBe(0.90);
    expect(snapshot.performanceScore).toBe(0.90);
  });

  it("fails gracefully when analyzer throws", () => {
    const analyzer = new Analyzer();
    // Provide a snapshot that the analyzer can handle, then force a crash.
    const originalAnalyze = analyzer.analyze.bind(analyzer);
    analyzer.analyze = vi.fn().mockImplementation(() => {
      throw new Error("analysis failure");
    }) as typeof analyzer.analyze;

    const loop = new RSILoop({ analyzer });
    const result = loop.runCycle();
    expect(result.success).toBe(false);
    expect(result.stageFailed).toBe("analyze");
  });

  // -----------------------------------------------------------------------
  // Verifier rejects high-risk proposals
  // -----------------------------------------------------------------------

  it("verifier rejects proposals that exceed max risk", () => {
    const verifier = new Verifier({ maxRiskAccepted: "low" });
    const proposer = new Proposer();
    // Force a proposal with risk "high" by triggering a critical finding.
    // We'll directly test the verifier behavior to be deterministic.
    const proposal: ImprovementProposal = {
      id: "test-001",
      title: "Test high-risk change",
      domain: "config",
      description: "A high-risk proposal",
      expectedImpact: "+50% improvement",
      riskLevel: "high",
      sourceFinding: "performanceScore",
    };

    const snapshot = fixedSnapshot(0.5, 0.5, 0.5);
    const verdict = verifier.verify(proposal, snapshot);
    expect(verdict.passed).toBe(false);
    expect(verdict.reason).toContain("exceeds max accepted");
  });

  it("verifier accepts low-risk proposals with maxRiskAccepted=medium", () => {
    const verifier = new Verifier({ maxRiskAccepted: "medium" });
    const proposal: ImprovementProposal = {
      id: "test-002",
      title: "Test low-risk change",
      domain: "test",
      description: "A safe proposal",
      expectedImpact: "+10% improvement",
      riskLevel: "low",
      sourceFinding: "coverageScore",
    };

    const snapshot = fixedSnapshot();
    const verdict = verifier.verify(proposal, snapshot);
    expect(verdict.passed).toBe(true);
    expect(verdict.reason).toContain("Ready for human approval");
  });
});
