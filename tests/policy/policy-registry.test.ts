/**
 * claw-rsi v6.0.0-rc.1 — policy registry tests (task I-5; design §3.1/§3.3).
 * π⁰ anchoring, content-addressing equality/order-independence, validation.
 */

import { describe, it, expect } from "vitest";
import { DECISION_POINT_ID_LIST } from "../../src/replay/types.js";
import type { DecisionChoice } from "../../src/replay/types.js";
import { getDecisionPoint } from "../../src/replay/decision-points.js";
import {
  canonicalPolicyString,
  initialPolicy,
  policyIdOf,
  validatePolicyChoices,
} from "../../src/policy/policy-registry.js";

describe("π⁰ anchoring (I-5)", () => {
  it("π⁰ choices are deep-equal to defaultChoice() × 5 (default drift turns this red)", () => {
    const zero = initialPolicy(1000);
    const expected = DECISION_POINT_ID_LIST.map((point) => getDecisionPoint(point).defaultChoice());
    expect(zero.choices).toEqual(expected);
    expect(zero.parentId).toBeNull();
    expect(zero.derivedFrom).toBe("initial-default");
    expect(zero.id).toBe(policyIdOf(expected));
  });
});

describe("content-addressed identity (design §3.1)", () => {
  const base = initialPolicy(0).choices;

  it("same strategy → same id regardless of construction order or instance", () => {
    const reordered = [...base].reverse().map((choice) => ({ ...choice }));
    expect(policyIdOf(reordered)).toBe(policyIdOf(base));
    expect(policyIdOf(base.map((choice) => JSON.parse(JSON.stringify(choice)) as DecisionChoice))).toBe(policyIdOf(base));
  });

  it("canonical string is independent of raw key insertion order", () => {
    const choice = base.find((c) => c.decisionPoint === "proposal-selection")! as { decisionPoint: string; maxPerCycle: number };
    const shuffledKeys = { maxPerCycle: choice.maxPerCycle, decisionPoint: choice.decisionPoint } as unknown as DecisionChoice;
    const withShuffled = base.map((c) => (c.decisionPoint === "proposal-selection" ? shuffledKeys : c));
    expect(canonicalPolicyString(withShuffled)).toBe(canonicalPolicyString(base));
  });

  it("any numeric change flips the id", () => {
    const changed = base.map((choice) =>
      choice.decisionPoint === "proposal-selection" ? { ...choice, maxPerCycle: choice.maxPerCycle + 1 } : choice,
    );
    expect(policyIdOf(changed)).not.toBe(policyIdOf(base));
  });

  it("ids never rely on sequence numbers (format is π:<16 hex>)", () => {
    expect(policyIdOf(base)).toMatch(/^π:[0-9a-f]{16}$/);
  });
});

describe("validatePolicyChoices", () => {
  const base = initialPolicy(0).choices;

  it("accepts a complete five-point set", () => {
    expect(validatePolicyChoices(base)).toEqual({ ok: true });
  });

  it("rejects missing, duplicate, and malformed choices", () => {
    expect(validatePolicyChoices(base.slice(0, 4)).ok).toBe(false); // missing one point
    expect(validatePolicyChoices([...base, base[0]]).ok).toBe(false); // duplicate point
    expect(validatePolicyChoices([{ decisionPoint: "proposal-selection" } as never, ...base.slice(1)]).ok).toBe(false);
  });
});
