/**
 * S3 T-LEAK / T-STAB / T-COST — the three admission gates.
 */

import { describe, it, expect } from "vitest";
import {
  screenForTaskSpecificContent,
  screenProposalsBeforeScoring,
} from "../src/evolution/leakage_critic.js";
import {
  aggregateRepeatMetrics,
  estimateNoiseBand,
  evaluateStabilityFloor,
} from "../src/sandbox/stability.js";
import { RrsiCostGate, calibrateCostBeta } from "../src/environment/cost-gate.js";
import { DISABLED_COST_GATE } from "../src/environment/types.js";
import type { EvoProposal } from "../src/evolution/types.js";

const proposal = (over: Partial<EvoProposal> = {}): EvoProposal => ({
  id: "p1",
  title: "improve general coverage",
  targetModule: "cog",
  action: "tune",
  currentValue: 0.5,
  expectedValue: 0.55,
  risk: "low",
  rationale: "A general mechanism, not tied to one task.",
  createdAt: 1,
  ...over,
});

describe("S3 — leakage gate (pre-scorer)", () => {
  it("clears general content and flags task/session-specific content", () => {
    expect(screenForTaskSpecificContent("general mechanism for coverage").status).toBe("clear");
    const run = screenForTaskSpecificContent("fix run-20261019-abc specifically");
    expect(run.status).toBe("flagged");
    expect(run.matches).toContain("run-20261019-abc");
    expect(screenForTaskSpecificContent("tune for the held-out set").status).toBe("flagged");
  });

  it("withholds flagged proposals from scoring but keeps them for audit", () => {
    const clean = proposal({ id: "clean" });
    const leaky = proposal({
      id: "leaky",
      title: "fix task-20261019-xyz",
      rationale: "specifically for that task",
    });
    const result = screenProposalsBeforeScoring([clean, leaky]);
    expect(result.allowed.map((p) => p.id)).toEqual(["clean"]);
    expect(result.flagged.map((f) => f.proposal.id)).toEqual(["leaky"]);
    expect(result.flagged[0].screen.reason).toMatch(/task\/session-specific/);
  });

  it("supports explicit marker/pattern overrides", () => {
    expect(
      screenForTaskSpecificContent("contains SECRET-MARKER", { markers: ["SECRET-MARKER"] }).status,
    ).toBe("flagged");
    expect(
      screenForTaskSpecificContent("inline 42", { patterns: [/\b42\b/] }).status,
    ).toBe("flagged");
  });
});

describe("S3 — stability floor", () => {
  it("aggregates repeats by median and estimates δ_observed from quantiles", () => {
    expect(
      aggregateRepeatMetrics([
        { failed: 1, tests: 10 },
        { failed: 3, tests: 12 },
        { failed: 2, tests: 11 },
      ]),
    ).toEqual({ failed: 2, tests: 11 });

    expect(estimateNoiseBand([])).toBeNull();
    expect(estimateNoiseBand([1])).toBeNull();
    expect(estimateNoiseBand([1, 2, 3])).toBeCloseTo(0.9, 12);
  });

  it("applies ΔS >= −δ_observed with an explicit cold start", () => {
    expect(evaluateStabilityFloor(0.5, 0.5).status).toBe("admitted");
    expect(evaluateStabilityFloor(-0.5, 0.5).status).toBe("admitted");
    expect(evaluateStabilityFloor(-0.51, 0.5).status).toBe("rejected");
    expect(evaluateStabilityFloor(0.1, null)).toMatchObject({
      status: "cold-start",
      deltaObserved: null,
    });
    expect(() => evaluateStabilityFloor(0.1, -0.2)).toThrow(/non-negative/);
  });
});

describe("S3 — cost gate (default disabled)", () => {
  it("evaluates ΔCost <= β0 + β1·max(ΔS,0), including boundaries", () => {
    const gate = new RrsiCostGate();
    expect(
      gate.evaluate({ deltaS: 0, deltaCost: 0.02, beta0: 0.02, beta1: 0.25 }),
    ).toEqual({ admitted: true, reason: "within-envelope" });
    expect(
      gate.evaluate({ deltaS: -0.5, deltaCost: 0.02, beta0: 0.02, beta1: 0.25 }),
    ).toEqual({ admitted: true, reason: "within-envelope" });
    expect(
      gate.evaluate({ deltaS: 0.1, deltaCost: 0.05, beta0: 0.02, beta1: 0.25 }),
    ).toEqual({ admitted: false, reason: "cost-exceeds", excess: 0.005 });
  });

  it("calibrates a conservative envelope and returns null without samples", () => {
    expect(calibrateCostBeta([])).toBeNull();
    expect(
      calibrateCostBeta([
        { deltaS: 0, deltaCost: 0.02 },
        { deltaS: -0.1, deltaCost: 0.03 },
        { deltaS: 0.2, deltaCost: 0.1 },
      ]),
    ).toEqual({ beta0: 0.03, beta1: 0.35, samples: 3 });
  });

  it("the default gate remains disabled and always passes", () => {
    expect(
      DISABLED_COST_GATE.evaluate({ deltaS: 0, deltaCost: 99, beta0: 0, beta1: 0 }),
    ).toEqual({ admitted: true, reason: "disabled" });
  });
});
