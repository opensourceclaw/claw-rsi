import { describe, it, expect } from "vitest";
import {
  ProposalValidator,
  LEAKAGE_BENCHMARK_MARKERS,
  LEAKAGE_LAZY_ACTIONS,
  LEAKAGE_REASON_BENCHMARK,
  LEAKAGE_REASON_LAZY,
} from "../src/evolution/proposal_validator";
import type { EvoProposal, EvoTarget, EvoAction, EvoRisk } from "../src/evolution/types";

// ── helpers ────────────────────────────────────────────────────────────────

function prop(overrides?: Partial<EvoProposal>): EvoProposal {
  return {
    id: "p-1",
    title: "tune mem",
    targetModule: "mem" as EvoTarget,
    action: "tune" as EvoAction,
    currentValue: 0.7,
    expectedValue: 0.8,
    risk: "low" as EvoRisk,
    rationale: "mem module has 15% improvement potential (stable trend).",
    createdAt: 0,
    ...overrides,
  };
}

/** v6.1.0 three-gate array — the exact OFF-state gate order. */
const V610_GATES = ["safety", "plausibility", "governance"];

// ── A. gate layering / byte-lock (design §3) ───────────────────────────────

describe("ProposalValidator — leakage gate layering", () => {
  it("disabled (default) ⇒ exactly the v6.1.0 three gates, no leakage", () => {
    const result = new ProposalValidator().validate(prop());
    expect(result.gates.map((g) => g.gate)).toEqual(V610_GATES);
    expect(result.gates.some((g) => g.gate === "leakage")).toBe(false);
  });

  it("disabled via explicit opts ⇒ still the three gates", () => {
    const result = new ProposalValidator().validate(prop(), { leakageEnabled: false });
    expect(result.gates.map((g) => g.gate)).toEqual(V610_GATES);
  });

  it("enabled ⇒ leakage gate is ordered FIRST, before safety", () => {
    const result = new ProposalValidator().validate(prop(), { leakageEnabled: true });
    expect(result.gates.map((g) => g.gate)).toEqual(["leakage", ...V610_GATES]);
    expect(result.gates[0]?.gate).toBe("leakage");
  });

  it("validateAll threads the flag through", () => {
    const validator = new ProposalValidator();
    const results = validator.validateAll([prop({ id: "a" }), prop({ id: "b" })], {
      leakageEnabled: true,
    });
    expect(results.every((r) => r.gates[0]?.gate === "leakage")).toBe(true);
  });
});

// ── B. Family A — benchmark-specific content (ruling R4) ────────────────────

describe("ProposalValidator — Family A benchmark-specific", () => {
  it("benchmark marker in rationale ⇒ rejected with structured reason", () => {
    const result = new ProposalValidator().validate(
      prop({ rationale: "Raise the score on the held-out evaluation set." }),
      { leakageEnabled: true },
    );
    const gate = result.gates.find((g) => g.gate === "leakage")!;
    expect(gate.passed).toBe(false);
    expect(gate.reason).toBe(LEAKAGE_REASON_BENCHMARK);
    expect(result.passed).toBe(false);
  });

  it("marker in title ⇒ rejected", () => {
    const result = new ProposalValidator().validate(
      prop({ title: "tune for the leaderboard" }),
      { leakageEnabled: true },
    );
    expect(result.gates.find((g) => g.gate === "leakage")?.reason).toBe(LEAKAGE_REASON_BENCHMARK);
  });

  it("matching is case-insensitive", () => {
    const result = new ProposalValidator().validate(
      prop({ rationale: "Target the BENCHMARK directly." }),
      { leakageEnabled: true },
    );
    expect(result.gates.find((g) => g.gate === "leakage")?.reason).toBe(LEAKAGE_REASON_BENCHMARK);
  });

  it("every documented marker is detected", () => {
    const validator = new ProposalValidator();
    for (const marker of LEAKAGE_BENCHMARK_MARKERS) {
      const result = validator.validate(
        prop({ rationale: `rationale bound to ${marker} specifics` }),
        { leakageEnabled: true },
      );
      expect(result.gates.find((g) => g.gate === "leakage")?.passed).toBe(false);
    }
  });

  it("honours a custom marker list", () => {
    const validator = new ProposalValidator({ leakageMarkers: ["custom-canary"] });
    expect(
      validator.validate(prop({ rationale: "tune for the benchmark" }), { leakageEnabled: true })
        .gates.find((g) => g.gate === "leakage")?.passed,
    ).toBe(true);
    expect(
      validator.validate(prop({ rationale: "tune the custom-canary path" }), { leakageEnabled: true })
        .gates.find((g) => g.gate === "leakage")?.passed,
    ).toBe(false);
  });
});

// ── C. Family B — lazy mechanism (ruling R4) ────────────────────────────────

describe("ProposalValidator — Family B lazy mechanism", () => {
  it("each lazy action ⇒ rejected with the lazy reason", () => {
    const validator = new ProposalValidator();
    for (const action of LEAKAGE_LAZY_ACTIONS) {
      const result = validator.validate(prop({ action }), { leakageEnabled: true });
      const gate = result.gates.find((g) => g.gate === "leakage")!;
      expect(gate.passed).toBe(false);
      expect(gate.reason).toBe(LEAKAGE_REASON_LAZY);
    }
  });

  it("non-lazy actions pass the leakage gate", () => {
    const validator = new ProposalValidator();
    for (const action of ["tune", "replace", "add"] as EvoAction[]) {
      const gate = validator
        .validate(prop({ action }), { leakageEnabled: true })
        .gates.find((g) => g.gate === "leakage")!;
      expect(gate.passed).toBe(true);
    }
  });

  it("Family A takes precedence over Family B when both match", () => {
    const result = new ProposalValidator().validate(
      prop({ action: "disable", rationale: "disable the benchmark-specific probe" }),
      { leakageEnabled: true },
    );
    expect(result.gates.find((g) => g.gate === "leakage")?.reason).toBe(LEAKAGE_REASON_BENCHMARK);
  });
});

// ── D. fail-open (no-fabrication red line, design §5) ───────────────────────

describe("ProposalValidator — fail-open posture", () => {
  it("a clean proposal passes the leakage gate (no guessing)", () => {
    const result = new ProposalValidator().validate(prop(), { leakageEnabled: true });
    const gate = result.gates.find((g) => g.gate === "leakage")!;
    expect(gate.passed).toBe(true);
    expect(result.passed).toBe(true);
  });

  it("the leakage gate is read-only over the proposal (GAI red line)", () => {
    const original = prop();
    const snapshot = JSON.stringify(original);
    new ProposalValidator().validate(original, { leakageEnabled: true });
    expect(JSON.stringify(original)).toBe(snapshot);
  });
});
