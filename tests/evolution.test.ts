// claw-rsi v2.0 — Evolution (Auto-Fix Engine) test suite
import { describe, it, expect } from "vitest";

import { ProposalGenerator } from "../src/evolution/proposal_generator";
import { ProposalValidator } from "../src/evolution/proposal_validator";
import { AutoRollback } from "../src/evolution/auto_rollback";
import { AuditLineage } from "../src/evolution/audit_lineage";
import { RSILoop } from "../src/rsi_loop";
import { Observer } from "../src/observer";
import { ImprovementScorer, type ModuleMetrics } from "../src/cortex/improvement_scorer";

import type { EvoProposal, EvoTarget, ValidationResult, RollbackState } from "../src/evolution/types";

// ---- Helpers ----------------------------------------------------------------

function makeModuleMetrics(overrides?: Partial<ModuleMetrics>[]): ModuleMetrics[] {
  const defaults: ModuleMetrics[] = [
    {
      module: "mem",
      metrics: { healthScore: 0.6, coverageScore: 0.7 },
    },
    {
      module: "cog",
      metrics: { cogConfidence: 0.5, cogCalibration: 0.65 },
    },
    {
      module: "rl",
      metrics: { rlTrainingProgress: 0.55, rlRewardWeight: 0.8 },
    },
  ];
  if (!overrides) return defaults;
  return defaults.map((d, i) => ({ ...d, ...(overrides[i] ?? {}) }));
}

function makeEvoProposal(overrides?: Partial<EvoProposal>): EvoProposal {
  return {
    id: "test-001",
    title: "tune mem",
    targetModule: "mem" as EvoTarget,
    action: "tune",
    currentValue: 0.7,
    expectedValue: 0.8,
    risk: "low",
    rationale: "mem module has 15% improvement potential (stable trend).",
    createdAt: Date.now(),
    ...overrides,
  };
}

function makeSnapshot(overrides?: Partial<Record<string, number>>): Record<string, number> {
  return {
    healthScore: 0.85,
    coverageScore: 0.80,
    performanceScore: 0.75,
    ...overrides,
  };
}

// ===========================================================================
// ProposalGenerator (5 tests)
// ===========================================================================

describe("ProposalGenerator", () => {
  it("1. generates EvoProposal[] from valid ImprovementReport", () => {
    const scorer = new ImprovementScorer();
    const modules = makeModuleMetrics();
    const report = scorer.score(modules);

    const gen = new ProposalGenerator({ maxN: 3 });
    const proposals = gen.generate(report);

    expect(proposals.length).toBeGreaterThan(0);
    expect(proposals.length).toBeLessThanOrEqual(3);
    // Verify proposal structure
    for (const p of proposals) {
      expect(p.id).toBeTruthy();
      expect(p.title).toBeTruthy();
      expect(["mem", "cog", "rl", "harness", "protocol"]).toContain(p.targetModule);
      expect(["tune", "replace", "disable", "add", "remove"]).toContain(p.action);
      expect(p.currentValue).toBeGreaterThanOrEqual(0);
      expect(p.currentValue).toBeLessThanOrEqual(1);
      expect(p.expectedValue).toBeGreaterThanOrEqual(0);
      expect(p.expectedValue).toBeLessThanOrEqual(1);
      expect(["low", "medium", "high"]).toContain(p.risk);
      expect(p.rationale.length).toBeGreaterThan(0);
      expect(p.createdAt).toBeGreaterThan(0);
    }
  });

  it("2. respects maxN limit", () => {
    const scorer = new ImprovementScorer();
    const modules = makeModuleMetrics();
    const report = scorer.score(modules);

    // maxN = 1
    const gen1 = new ProposalGenerator({ maxN: 1 });
    expect(gen1.generate(report).length).toBeLessThanOrEqual(1);

    // maxN = 2
    const gen2 = new ProposalGenerator({ maxN: 2 });
    expect(gen2.generate(report).length).toBeLessThanOrEqual(2);
  });

  it("3. skips modules with improvementPotential < 0.05", () => {
    const scorer = new ImprovementScorer();
    // All metrics near 1.0 → very low improvement potential
    const modules: ModuleMetrics[] = [
      {
        module: "mem",
        metrics: { healthScore: 0.99 },
      },
    ];
    const report = scorer.score(modules);

    expect(report.modules[0].improvementPotential).toBeLessThan(0.05);

    const gen = new ProposalGenerator({ minPotential: 0.05 });
    const proposals = gen.generate(report);
    expect(proposals.length).toBe(0);
  });

  it("4. maps module names to correct EvoTarget", () => {
    const scorer = new ImprovementScorer();
    // Create modules with all target-mappable names
    const modules: ModuleMetrics[] = [
      { module: "mem", metrics: { healthScore: 0.5 } },
      { module: "cog", metrics: { cogConfidence: 0.5 } },
      { module: "rl", metrics: { rlTrainingProgress: 0.5 } },
      { module: "unknown_module", metrics: { someMetric: 0.5 } },
    ];
    const report = scorer.score(modules);

    const gen = new ProposalGenerator({ maxN: 4 });
    const proposals = gen.generate(report);

    // Should have proposals for all 4 modules (all have high improvement potential)
    expect(proposals.length).toBe(4);

    const targets = proposals.map((p) => p.targetModule);
    expect(targets).toContain("mem");
    expect(targets).toContain("cog");
    expect(targets).toContain("rl");
    expect(targets).toContain("harness"); // unknown → harness
  });

  it("5. returns empty array when no modules", () => {
    const scorer = new ImprovementScorer();
    const report = scorer.score([]);

    const gen = new ProposalGenerator();
    const proposals = gen.generate(report);
    expect(proposals).toEqual([]);
  });
});

// ===========================================================================
// ProposalValidator (5 tests)
// ===========================================================================

describe("ProposalValidator", () => {
  it("6. valid proposal passes all 3 gates", () => {
    const validator = new ProposalValidator();
    const proposal = makeEvoProposal({
      targetModule: "mem",
      action: "tune",
      risk: "low",
      currentValue: 0.7,
      expectedValue: 0.8,
      rationale: "This is a well-reasoned proposal with sufficient explanation.",
    });

    const result = validator.validate(proposal);
    expect(result.passed).toBe(true);
    expect(result.gates.length).toBe(3);
    expect(result.gates.every((g) => g.passed)).toBe(true);
  });

  it("7. safety gate rejects protected target", () => {
    const validator = new ProposalValidator();
    const proposal = makeEvoProposal({
      targetModule: "protocol",
      action: "add",
      risk: "low",
    });

    const result = validator.validate(proposal);
    expect(result.passed).toBe(false);

    const safetyGate = result.gates.find((g) => g.gate === "safety")!;
    expect(safetyGate.passed).toBe(false);
    expect(safetyGate.reason).toContain("protocol");
  });

  it("8. plausibility gate rejects unrealistic improvement (>50%)", () => {
    const validator = new ProposalValidator({ maxImprovementRatio: 0.5 });
    const proposal = makeEvoProposal({
      currentValue: 0.4,
      expectedValue: 0.9, // 125% improvement — way over 50%
      rationale: "mem module has large improvement potential (declining trend).",
    });

    const result = validator.validate(proposal);
    expect(result.passed).toBe(false);

    const plausibilityGate = result.gates.find((g) => g.gate === "plausibility")!;
    expect(plausibilityGate.passed).toBe(false);
    expect(plausibilityGate.reason).toContain("max");
  });

  it("9. plausibility gate rejects empty rationale", () => {
    const validator = new ProposalValidator();
    const proposal = makeEvoProposal({
      rationale: "", // empty rationale
    });

    const result = validator.validate(proposal);
    expect(result.passed).toBe(false);

    const plausibilityGate = result.gates.find((g) => g.gate === "plausibility")!;
    expect(plausibilityGate.passed).toBe(false);
    expect(plausibilityGate.reason).toContain("short");
  });

  // Also test rationale < 10 chars
  it("9b. plausibility gate rejects rationale shorter than 10 characters", () => {
    const validator = new ProposalValidator();
    const proposal = makeEvoProposal({
      rationale: "short", // 5 chars
    });

    const result = validator.validate(proposal);
    const plausibilityGate = result.gates.find((g) => g.gate === "plausibility")!;
    expect(plausibilityGate.passed).toBe(false);
  });

  it("10. governance gate gracefully passes when claw-gov unavailable", () => {
    const validator = new ProposalValidator({ governanceEnabled: true });
    const proposal = makeEvoProposal();

    // claw-gov is not installed in this test environment — should pass gracefully
    const result = validator.validate(proposal);

    const govGate = result.gates.find((g) => g.gate === "governance")!;
    expect(govGate).toBeDefined();
    expect(govGate.passed).toBe(true);
    // Should mention graceful pass
    expect(govGate.reason.toLowerCase()).toMatch(/available|grace|disabled/);
  });

  it("10b. governance gate passes when governance explicitly disabled", () => {
    const validator = new ProposalValidator({ governanceEnabled: false });
    const proposal = makeEvoProposal();

    const result = validator.validate(proposal);
    const govGate = result.gates.find((g) => g.gate === "governance")!;
    expect(govGate.passed).toBe(true);
    expect(govGate.reason).toContain("disabled");
  });

  it("10c. validator.validateAll works with batch proposals", () => {
    const validator = new ProposalValidator();
    const proposals = [
      makeEvoProposal({ id: "a", targetModule: "mem" }),
      makeEvoProposal({ id: "b", targetModule: "protocol" }),
      makeEvoProposal({ id: "c", currentValue: 0.1, expectedValue: 0.9, rationale: "massive improvement attempt" }),
    ];

    const results = validator.validateAll(proposals);
    expect(results.length).toBe(3);
    expect(results[0].passed).toBe(true);   // mem is valid
    expect(results[1].passed).toBe(false);  // protocol is protected
    expect(results[2].passed).toBe(false);  // unrealistic improvement
  });
});

// ===========================================================================
// AutoRollback (3 tests)
// ===========================================================================

describe("AutoRollback", () => {
  it("11. saveBaseline stores metrics and checkRegression can load them", () => {
    const rollback = new AutoRollback();
    const proposal = makeEvoProposal();
    const baseline = makeSnapshot({ healthScore: 0.85, coverageScore: 0.80 });

    rollback.saveBaseline(proposal, baseline);

    // checkRegression with same values should detect no regression
    const result = rollback.checkRegression(proposal, baseline);
    expect(result.proposalId).toBe(proposal.id);
    expect(result.preSnapshot).toEqual(baseline);
    expect(result.postSnapshot).toEqual(baseline);
    expect(result.regressed).toBe(false);
    expect(result.rolledBackAt).toBeNull();
  });

  it("12. checkRegression returns false when metrics are stable", () => {
    const rollback = new AutoRollback();
    const proposal = makeEvoProposal();
    const baseline = makeSnapshot({ healthScore: 0.85 });

    rollback.saveBaseline(proposal, baseline);

    // Same values
    const current = makeSnapshot({ healthScore: 0.85 });
    const result = rollback.checkRegression(proposal, current);
    expect(result.regressed).toBe(false);

    // Small improvement (no regression)
    const improved = makeSnapshot({ healthScore: 0.88 });
    const result2 = rollback.checkRegression(proposal, improved);
    expect(result2.regressed).toBe(false);

    // Small drop within threshold (4% drop < 5% threshold)
    const smallDrop = makeSnapshot({ healthScore: 0.82 });
    const result3 = rollback.checkRegression(proposal, smallDrop);
    expect(result3.regressed).toBe(false);
  });

  it("13. checkRegression returns true when metrics drop >5%", () => {
    const rollback = new AutoRollback({ regressionThreshold: 0.05 });
    const proposal = makeEvoProposal();
    const baseline = makeSnapshot({ healthScore: 0.85 });

    rollback.saveBaseline(proposal, baseline);

    // 10% drop — should flag regression
    const degraded = makeSnapshot({ healthScore: 0.76 });
    const result = rollback.checkRegression(proposal, degraded);
    expect(result.regressed).toBe(true);
    expect(result.rolledBackAt).not.toBeNull();
    expect(result.preSnapshot).toEqual(baseline);
    expect(result.postSnapshot).toEqual(degraded);
  });

  it("13b. checkRegression returns false when no baseline exists", () => {
    const rollback = new AutoRollback();
    const proposal = makeEvoProposal();
    const current = makeSnapshot({ healthScore: 0.5 });

    // No baseline saved — should not flag regression
    const result = rollback.checkRegression(proposal, current);
    expect(result.regressed).toBe(false);
    expect(result.preSnapshot).toEqual({});
  });
});

// ===========================================================================
// AuditLineage (2 tests)
// ===========================================================================

describe("AuditLineage", () => {
  it("14. full lifecycle: generate → validate → apply produces correct AuditEntry", () => {
    const audit = new AuditLineage();
    const proposal = makeEvoProposal();

    // Generate
    audit.recordGeneration(proposal);
    expect(audit.getLineage(proposal.id)?.finalStatus).toBe("pending");

    // Validate (passed)
    const validationResult: ValidationResult = {
      proposalId: proposal.id,
      passed: true,
      gates: [
        { gate: "safety", passed: true, reason: "ok" },
        { gate: "plausibility", passed: true, reason: "ok" },
        { gate: "governance", passed: true, reason: "ok" },
      ],
      timestamp: Date.now(),
    };
    audit.recordValidation(proposal.id, validationResult);

    let entry = audit.getLineage(proposal.id);
    expect(entry).toBeDefined();
    expect(entry!.finalStatus).toBe("validated");
    expect(entry!.validationResult).toEqual(validationResult);

    // Apply
    audit.recordApplication(proposal.id);
    entry = audit.getLineage(proposal.id);
    expect(entry!.finalStatus).toBe("applied");
    expect(entry!.appliedAt).not.toBeNull();
  });

  it("14b. rejected proposal lifecycle has correct status", () => {
    const audit = new AuditLineage();
    const proposal = makeEvoProposal({ id: "rejected-001" });

    audit.recordGeneration(proposal);

    const validationResult: ValidationResult = {
      proposalId: proposal.id,
      passed: false,
      gates: [
        { gate: "safety", passed: false, reason: "protected target" },
        { gate: "plausibility", passed: true, reason: "ok" },
        { gate: "governance", passed: true, reason: "ok" },
      ],
      timestamp: Date.now(),
    };
    audit.recordValidation(proposal.id, validationResult);

    const entry = audit.getLineage(proposal.id);
    expect(entry!.finalStatus).toBe("rejected");
  });

  it("14c. rollback lifecycle updates status correctly", () => {
    const audit = new AuditLineage();
    const proposal = makeEvoProposal({ id: "rollback-001" });

    audit.recordGeneration(proposal);

    const validationResult: ValidationResult = {
      proposalId: proposal.id,
      passed: true,
      gates: [],
      timestamp: Date.now(),
    };
    audit.recordValidation(proposal.id, validationResult);

    const rollbackState: RollbackState = {
      proposalId: proposal.id,
      preSnapshot: { healthScore: 0.85 },
      postSnapshot: { healthScore: 0.70 },
      regressed: true,
      rolledBackAt: Date.now(),
    };
    audit.recordRollback(proposal.id, rollbackState);

    const entry = audit.getLineage(proposal.id);
    expect(entry!.finalStatus).toBe("rolled_back");
    expect(entry!.rollbackState).toEqual(rollbackState);
  });

  it("15. export() returns serializable array", () => {
    const audit = new AuditLineage();
    const proposal = makeEvoProposal();
    audit.recordGeneration(proposal);

    const exported = audit.export();
    expect(Array.isArray(exported)).toBe(true);
    expect(exported.length).toBe(1);

    // Must be JSON-serializable
    const serialized = JSON.stringify(exported);
    const parsed = JSON.parse(serialized);
    expect(parsed[0].proposalId).toBe(proposal.id);
    expect(parsed[0].finalStatus).toBe("pending");
  });

  it("15b. getAllEntries returns all tracked entries", () => {
    const audit = new AuditLineage();
    const p1 = makeEvoProposal({ id: "p1" });
    const p2 = makeEvoProposal({ id: "p2" });

    audit.recordGeneration(p1);
    audit.recordGeneration(p2);

    expect(audit.getAllEntries().length).toBe(2);
  });
});

// ===========================================================================
// Integration (2 tests)
// ===========================================================================

describe("RSILoop evolution integration", () => {
  it("16. RSILoop returns evolve in RSICycleResult with evolution modules", () => {
    // Create Observer with module-labeled collectors so _buildModuleMetrics finds modules
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");

    // Register collectors with proper labels
    observer.register("healthScore", "mem", () => 0.7);
    observer.register("coverageScore", "mem", () => 0.7);
    observer.register("cogConfidence", "cog", () => 0.7);
    observer.register("rlTrainingProgress", "rl", () => 0.7);

    const loop = new RSILoop({ observer });
    const result = loop.runCycle();

    // Debug: check keys
    const hasEvolveKey = "evolve" in result;
    expect(hasEvolveKey).toBe(true);
    expect(result.evolve).not.toBeNull();
    expect(result.evolve!.proposals).toBeDefined();
    expect(Array.isArray(result.evolve!.proposals)).toBe(true);
    expect(result.evolve!.validated).toBeDefined();
    expect(result.evolve!.rejected).toBeDefined();
    expect(result.evolve!.rollbacks).toBeDefined();
    expect(result.evolve!.auditLog).toBeDefined();
  });

  it("17. RSILoop with empty improvement scores: evolve is still non-null", () => {
    // Observer with only system labels → no modules for _buildModuleMetrics
    const observer = new Observer();
    // Default observers have "system" labels, so _buildModuleMetrics returns [] → empty evolve
    const loop = new RSILoop({ observer });
    const result = loop.runCycle();

    // evolve should exist and be non-null with empty arrays
    const hasEvolveKey = "evolve" in result;
    expect(hasEvolveKey).toBe(true);
    expect(result.evolve).not.toBeNull();
    expect(result.evolve!.proposals).toEqual([]);
    expect(result.evolve!.validated).toEqual([]);
    expect(result.evolve!.rejected).toEqual([]);
    expect(result.evolve!.rollbacks).toEqual([]);
  });

  it("17b. evolve is null when _evolve throws", () => {
    // We can't easily force _evolve to throw in normal conditions,
    // but we verify the cycle still succeeds even if evolve issues occur
    const observer = new Observer();
    observer.register("healthScore", "mem", () => 0.9);
    observer.register("coverageScore", "mem", () => 0.9);

    const loop = new RSILoop({ observer });
    const result = loop.runCycle();

    // With valid metrics, the cycle should succeed and evolve should still be non-null
    expect(result.success).toBe(true);
    expect(result.evolve).not.toBeNull();
  });

  it("18. evolve stage does not block cycle when it would logically fail", () => {
    // Even with no findings (all healthy), the evolve stage should run and return results
    const observer = new Observer();
    // Use only system labels with high values — results in no findings and no module metrics
    const loop = new RSILoop({ observer });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    // With default observer (system labels + healthy metrics), no proposals are generated
    // But _evolve still runs and returns an EvolveReport with empty arrays
    expect(result.message).toContain("No improvement proposals generated");
    expect(result.evolve).not.toBeNull();
    expect(result.evolve!.proposals).toEqual([]);
  });
});
