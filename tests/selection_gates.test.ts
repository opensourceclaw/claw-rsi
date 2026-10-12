import { describe, it, expect } from "vitest";

import {
  SELECTION_S_STAR,
  NOISE_FLOOR_DELTA,
  SHAPING_W_S,
  SHAPING_W_C,
  SHAPING_W_N,
  COST_BETA0,
  COST_BETA1,
  STRUCTURAL_NOVELTY_COMPONENTS,
  MODULE_SCOPE_WINDOW,
  COST_REASON_OVER_BAND,
  COST_REASON_UNSOURCED,
  SHAPING_REASON_NONPOSITIVE,
  SHAPING_REASON_UNSOURCED,
  NOISE_FLOOR_REASON_BELOW,
  NOISE_FLOOR_REASON_UNSOURCED,
  isStructuralNovelty,
  resolveCostDelta,
  noiseFloorGate,
  shapingGate,
  costGate,
  evaluateSelectionGates,
  evaluateDomainGuard,
} from "../src/evolution/selection_gates";
import { ProposalValidator } from "../src/evolution/proposal_validator";
import { TARGET_TO_COMPONENT, COMPONENT_TAGS } from "../src/evolution/types";
import type { ComponentTag, EvoProposal } from "../src/evolution/types";

// ── helpers ────────────────────────────────────────────────────────────────

function proposal(overrides: Partial<EvoProposal> = {}): EvoProposal {
  return {
    id: "p-1",
    title: "tune mem",
    targetModule: "mem",
    action: "tune",
    currentValue: 0.5,
    expectedValue: 0.575,
    risk: "medium",
    rationale: "Raise the mem score via a general mechanism.",
    createdAt: 0,
    ...overrides,
  };
}

const gateNames = (gates: { gate: string }[]) => gates.map((g) => g.gate);

// ── A. non-compensatory conjunction (three independent vetoes) ──────────────

describe("E3 selection gates — conjunction", () => {
  it("all three gates pass for a gainful, cheap, above-floor candidate", () => {
    const gates = evaluateSelectionGates({
      component: "memory",
      sPrime: 0.9,
      deltaS: 1.0,
      deltaC: 0.05,
      deltaCalibrated: true,
    });
    expect(gateNames(gates)).toEqual(["noiseFloor", "shaping", "cost"]);
    expect(gates.every((g) => g.passed)).toBe(true);
  });

  it("a high S′ cannot buy a cost exemption (cost gate vetoes independently)", () => {
    // ΔS=0.5 ⇒ band = β0 + β1·0.5 = 0.05; ΔC=0.08 exceeds it.
    const gates = evaluateSelectionGates({
      component: "memory",
      sPrime: 5.0, // well above the noise floor
      deltaS: 0.5,
      deltaC: 0.08,
      deltaCalibrated: true,
    });
    const cost = gates.find((g) => g.gate === "cost")!;
    const shaping = gates.find((g) => g.gate === "shaping")!;
    expect(shaping.passed).toBe(true); // c = 0.5 − 0.08 + 1 = 1.42 > 0
    expect(cost.passed).toBe(false); // 0.08 > 0.05
    expect(cost.reason).toBe(COST_REASON_OVER_BAND);
    expect(gates.every((g) => g.passed)).toBe(false); // conjunction ⇒ rejected
  });

  it("the noise floor vetoes independently of a positive shaping score", () => {
    const gates = evaluateSelectionGates({
      component: "memory",
      sPrime: -0.5, // below S★ − δ = −0.02
      deltaS: 1.0,
      deltaC: 0.01,
      deltaCalibrated: true,
    });
    const floor = gates.find((g) => g.gate === "noiseFloor")!;
    expect(floor.passed).toBe(false);
    expect(floor.reason).toBe(NOISE_FLOOR_REASON_BELOW);
    expect(gates.find((g) => g.gate === "shaping")!.passed).toBe(true);
    expect(gates.every((g) => g.passed)).toBe(false);
  });

  it("the shaping gate vetoes independently (non-positive c)", () => {
    const gates = evaluateSelectionGates({
      component: "memory",
      sPrime: 0.9,
      deltaS: 0.1,
      deltaC: 5.0, // c = 0.1 − 5 + 1 < 0
      deltaCalibrated: true,
    });
    const shaping = gates.find((g) => g.gate === "shaping")!;
    expect(shaping.passed).toBe(false);
    expect(shaping.reason).toBe(SHAPING_REASON_NONPOSITIVE);
  });

  it("degrades every gate (fail-open) when no candidate-level source exists", () => {
    const gates = evaluateSelectionGates({ component: "memory" });
    expect(gates.every((g) => g.passed && g.degraded)).toBe(true);
    expect(gates.find((g) => g.gate === "noiseFloor")!.reason).toBe(NOISE_FLOOR_REASON_UNSOURCED);
    expect(gates.find((g) => g.gate === "shaping")!.reason).toBe(SHAPING_REASON_UNSOURCED);
    expect(gates.find((g) => g.gate === "cost")!.reason).toBe(COST_REASON_UNSOURCED);
  });
});

// ── B. ν / Kstr novelty ─────────────────────────────────────────────────────

describe("E3 selection gates — novelty (ν / Kstr)", () => {
  it("Kstr membership matches the ruling R8 component set", () => {
    for (const c of STRUCTURAL_NOVELTY_COMPONENTS) expect(isStructuralNovelty(c)).toBe(true);
    for (const c of ["prompt", "control-flow", "config", "output-plumbing", "context-management"] as ComponentTag[]) {
      expect(isStructuralNovelty(c)).toBe(false);
    }
    // Kstr is a strict subset of the E1 taxonomy whitelist
    for (const c of STRUCTURAL_NOVELTY_COMPONENTS) expect(COMPONENT_TAGS).toContain(c);
  });

  it("claw-ctx-class edit (cog → context-management) has ν ≡ 0", () => {
    expect(TARGET_TO_COMPONENT.cog).toBe("context-management");
    // c = 0.1 − 0.15 + ν. With ν=0 ⇒ −0.05 ≤ 0 (rejected); a structural component passes.
    const cog = shapingGate(0.1, 0.15, isStructuralNovelty(TARGET_TO_COMPONENT.cog) ? 1 : 0);
    expect(cog.passed).toBe(false);
    const mem = shapingGate(0.1, 0.15, isStructuralNovelty(TARGET_TO_COMPONENT.mem) ? 1 : 0);
    expect(mem.passed).toBe(true);
  });

  it("w_s/w_c/w_n weights enter the shaping score", () => {
    // c = w_s·ΔS − w_c·ΔC + w_n·ν
    const expected = SHAPING_W_S * 0.4 - SHAPING_W_C * 0.1 + SHAPING_W_N * 1;
    expect(expected).toBeGreaterThan(0);
    expect(shapingGate(0.4, 0.1, 1).passed).toBe(true);
    // a negative-ν case with the same ΔS/ΔC but ν=0 still passes here; verify the term exists
    expect(shapingGate(0.05, 0.1, 1).passed).toBe(SHAPING_W_S * 0.05 - SHAPING_W_C * 0.1 + SHAPING_W_N > 0);
  });
});

// ── C. cost constraint (ΔC ≤ β0 + β1·ΔS, rsi-native caliber) ────────────────

describe("E3 selection gates — cost", () => {
  it("resolveCostDelta prefers host tokens, falls back to attempts, else null", () => {
    expect(resolveCostDelta({ tokens: 5, attempts: 3 })).toBe(5);
    expect(resolveCostDelta({ tokens: null, attempts: 3 })).toBe(3);
    expect(resolveCostDelta({ attempts: 3 })).toBe(3);
    expect(resolveCostDelta({})).toBeNull();
    expect(resolveCostDelta(null)).toBeNull();
    expect(resolveCostDelta(undefined)).toBeNull();
  });

  it("passes within the band and marks the β-involved pass provisional", () => {
    const band = COST_BETA0 + COST_BETA1 * 0.5;
    const pass = costGate(band, 0.5);
    expect(pass.passed).toBe(true);
    expect(pass.provisional).toBe(true); // β0/β1 are DESIGN constants, not measured
    const over = costGate(band + 1e-9, 0.5);
    expect(over.passed).toBe(false);
    expect(over.reason).toBe(COST_REASON_OVER_BAND);
  });

  it("degrades (no fabrication) when there is no cost record", () => {
    expect(costGate(null, 0.5)).toMatchObject({ passed: true, degraded: true });
    expect(costGate(0.05, null)).toMatchObject({ passed: true, degraded: true });
  });
});

// ── D. module-scope limit (ruling R6) ───────────────────────────────────────

describe("E3 module scope", () => {
  it("one candidate mutates a single EvoTarget (type-guaranteed) and the window is 1", () => {
    expect(MODULE_SCOPE_WINDOW).toBe(1);
    const p = proposal();
    expect(typeof p.targetModule).toBe("string");
    expect(Object.keys(TARGET_TO_COMPONENT).sort()).toEqual(
      ["mem", "cog", "rl", "harness", "protocol"].sort(),
    );
  });
});

// ── E. gate face (ProposalValidator) ────────────────────────────────────────

describe("E3 gate face — ProposalValidator", () => {
  it("OFF ⇒ exactly the v6.1.0 three gates, no E3 fields", () => {
    const v = new ProposalValidator();
    const r = v.validate(proposal(), {});
    expect(gateNames(r.gates)).toEqual(["safety", "plausibility", "governance"]);
    for (const g of r.gates) {
      expect("degraded" in g).toBe(false);
      expect("segments" in g).toBe(false);
    }
  });

  it("selectionGates ON ⇒ three selection gates inserted, all degraded (no source)", () => {
    const v = new ProposalValidator();
    const r = v.validate(proposal(), { selectionGatesEnabled: true });
    expect(gateNames(r.gates)).toEqual([
      "noiseFloor",
      "shaping",
      "cost",
      "safety",
      "plausibility",
      "governance",
    ]);
    expect(r.passed).toBe(true); // fail-open
    for (const name of ["noiseFloor", "shaping", "cost"]) {
      expect(r.gates.find((g) => g.gate === name)!.degraded).toBe(true);
    }
  });

  it("domainGuard ON ⇒ single gate with three skipped-degraded segments", () => {
    const v = new ProposalValidator();
    const r = v.validate(proposal(), { domainGuardEnabled: true });
    expect(gateNames(r.gates)).toEqual(["domainGuard", "safety", "plausibility", "governance"]);
    const dg = r.gates[0];
    expect(dg.passed).toBe(true);
    expect(dg.degraded).toBe(true);
    expect(dg.segments!.map((s) => [s.name, s.status])).toEqual([
      ["programCheck", "skipped-degraded"],
      ["generalizationReview", "skipped-degraded"],
      ["executionVerification", "skipped-degraded"],
    ]);
  });

  it("both ON + leakage ⇒ order leakage → domainGuard → selection → safety…", () => {
    const v = new ProposalValidator();
    const r = v.validate(proposal(), {
      leakageEnabled: true,
      domainGuardEnabled: true,
      selectionGatesEnabled: true,
    });
    expect(gateNames(r.gates)).toEqual([
      "leakage",
      "domainGuard",
      "noiseFloor",
      "shaping",
      "cost",
      "safety",
      "plausibility",
      "governance",
    ]);
  });

  it("c passes but DomainGuard fails ⇒ rejected (independent veto via injection)", () => {
    const v = new ProposalValidator();
    const r = v.validate(proposal(), {
      domainGuardEnabled: true,
      candidateGateInputs: { "p-1": { domainGuard: { executionPassed: false } } },
    });
    const dg = r.gates.find((g) => g.gate === "domainGuard")!;
    expect(dg.passed).toBe(false);
    expect(r.passed).toBe(false);
    // the failing segment is named in the reason; the others are skipped-degraded
    expect(dg.reason).toContain("executionVerification");
    expect(dg.segments!.find((s) => s.name === "executionVerification")!.status).toBe("fail");
  });

  it("high S′ but cost over-band ⇒ rejected (score cannot buy a cost exemption)", () => {
    const v = new ProposalValidator();
    const r = v.validate(proposal(), {
      selectionGatesEnabled: true,
      candidateGateInputs: {
        "p-1": { selection: { component: "memory", sPrime: 9, deltaS: 0.5, deltaC: 5, deltaCalibrated: true } },
      },
    });
    expect(r.gates.find((g) => g.gate === "noiseFloor")!.passed).toBe(true);
    expect(r.gates.find((g) => g.gate === "cost")!.passed).toBe(false);
    expect(r.passed).toBe(false);
  });
});

// ── F. DomainGuard composite (direct) ───────────────────────────────────────

describe("E3 DomainGuard", () => {
  it("no inputs ⇒ passes, all segments skipped-degraded", () => {
    const g = evaluateDomainGuard({});
    expect(g.passed).toBe(true);
    expect(g.degraded).toBe(true);
    expect(g.segments!.every((s) => s.status === "skipped-degraded")).toBe(true);
  });

  it("an explicit structural failure rejects; a pass elsewhere keeps fail-open", () => {
    const fail = evaluateDomainGuard({ programCheckPassed: false });
    expect(fail.passed).toBe(false);
    expect(fail.reason).toBe("domainGuard:programCheck");
    const pass = evaluateDomainGuard({ programCheckPassed: true });
    expect(pass.passed).toBe(true);
    expect(pass.degraded).toBe(true); // the other two segments still lack a source
  });

  it("all segments sourced and passing ⇒ not degraded", () => {
    const g = evaluateDomainGuard({
      programCheckPassed: true,
      generalizationPassed: true,
      executionPassed: true,
    });
    expect(g.passed).toBe(true);
    expect(g.degraded).toBe(false);
  });
});

// ── G. constant face is centralized (red line) ──────────────────────────────

describe("E3 constant face", () => {
  it("exposes the §4 constants", () => {
    expect(SELECTION_S_STAR).toBe(0);
    expect(NOISE_FLOOR_DELTA).toBe(0.02);
    expect([SHAPING_W_S, SHAPING_W_C, SHAPING_W_N]).toEqual([1.0, 1.0, 1.0]);
    expect(COST_BETA0).toBe(0.0);
    expect(COST_BETA1).toBe(0.1);
  });

  it("noiseFloorGate returns a structured reason, never a fabricated score", () => {
    expect(noiseFloorGate(undefined).reason).toBe(NOISE_FLOOR_REASON_UNSOURCED);
    expect(noiseFloorGate(0.9, false).provisional).toBeUndefined();
  });
});
