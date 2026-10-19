/**
 * Plan C — evaluatorImmutability gate (Harness-RSI §2/§6.5).
 *
 * T-EVAL: a proposal touching a protected evaluator surface is hard-rejected
 *         with reason `evaluatorImmunity:protected-surface`.
 * T-HUMAN: a protected-surface proposal carrying `requiresHumanRuling` is never
 *          auto-adopted — it lands in the human ruling bucket.
 * Regression: an untouched proposal keeps the exact pre-C `gates[]` array.
 */

import { describe, it, expect } from "vitest";

import {
  EVALUATOR_IMMUNITY_REASON_HUMAN,
  EVALUATOR_IMMUNITY_REASON_SURFACE,
  ProposalValidator,
} from "../src/evolution/proposal_validator";
import type { ProposalGenerator } from "../src/evolution/proposal_generator";
import { RSILoop } from "../src/rsi_loop";
import { Observer } from "../src/observer";
import type { HealthSnapshot } from "../src/observer";
import type { AnalysisReport } from "../src/analyzer";
import type { EvoProposal } from "../src/evolution/types";

const proposal = (over: Partial<EvoProposal> = {}): EvoProposal => ({
  id: "p1",
  title: "adjust effect threshold",
  targetModule: "harness",
  action: "tune",
  currentValue: 0.5,
  expectedValue: 0.55,
  risk: "low",
  rationale: "The effect threshold should be tuned to the observed spread.",
  createdAt: 1,
  ...over,
});

describe("evaluatorImmutability — validator (T-EVAL)", () => {
  it("hard-rejects a default protected surface with the right reason", () => {
    const result = new ProposalValidator().validate(
      proposal({ touchedSurfaces: ["src/sandbox/measure-runner.ts"] }),
    );
    expect(result.passed).toBe(false);
    const gate = result.gates.find((g) => g.gate === "evaluatorImmutability");
    expect(gate?.passed).toBe(false);
    expect(gate?.reason).toContain(EVALUATOR_IMMUNITY_REASON_SURFACE);
  });

  it("covers effect thresholds and acceptance-criteria defaults", () => {
    for (const surface of ["src/effect-tracker.ts", "src/replay/acceptance-score.ts"]) {
      const result = new ProposalValidator().validate(proposal({ touchedSurfaces: [surface] }));
      expect(result.passed).toBe(false);
      expect(result.gates[0].gate).toBe("evaluatorImmutability");
    }
  });

  it("matches a directory touch that contains a protected surface", () => {
    const result = new ProposalValidator().validate(
      proposal({ touchedSurfaces: ["src/sandbox"] }),
    );
    expect(result.passed).toBe(false);
    expect(result.gates[0].reason).toContain("src/sandbox/measure-runner.ts");
  });

  it("honours an explicit protectedSurfaces config list", () => {
    const validator = new ProposalValidator({
      protectedSurfaces: ["src/custom/evaluator.ts"],
    });
    expect(validator.validate(proposal({ touchedSurfaces: ["src/custom/evaluator.ts"] })).passed).toBe(
      false,
    );
    // The defaults are replaced by the explicit list — untouched by it.
    expect(
      validator.validate(proposal({ touchedSurfaces: ["src/sandbox/measure-runner.ts"] })).passed,
    ).toBe(true);
  });

  it("an untouched proposal keeps the exact pre-C gates[] array", () => {
    const result = new ProposalValidator().validate(proposal());
    expect(result.gates.map((g) => g.gate)).toEqual(["safety", "plausibility", "governance"]);
    expect(result.passed).toBe(true);
    expect("requiresHumanRuling" in result).toBe(false);
  });
});

describe("evaluatorImmutability — human ruling channel (T-HUMAN)", () => {
  it("marks a requiresHumanRuling protected proposal for human ruling", () => {
    const result = new ProposalValidator().validate(
      proposal({
        touchedSurfaces: ["src/effect-tracker.ts"],
        requiresHumanRuling: true,
      }),
    );
    expect(result.passed).toBe(false);
    expect(result.requiresHumanRuling).toBe(true);
    expect(result.gates[0].reason).toContain(EVALUATOR_IMMUNITY_REASON_HUMAN);
  });
});

function snapshot(): HealthSnapshot {
  return {
    healthScore: 0.5,
    coverageScore: 0.5,
    performanceScore: 0.5,
    sourceLabels: { healthScore: "mem", coverageScore: "cog", performanceScore: "rl" },
  };
}

const ANALYSIS: AnalysisReport = { findings: [], summary: "n/a" };

function generatorReturning(candidate: EvoProposal): ProposalGenerator {
  return { generate: () => [candidate] } as unknown as ProposalGenerator;
}

describe("evaluatorImmutability — evolve routing", () => {
  it("a protected proposal is rejected, never validated", () => {
    const candidate = proposal({ id: "protected", touchedSurfaces: ["src/effect-tracker.ts"] });
    const loop = new RSILoop({
      observer: new Observer(),
      proposalGenerator: generatorReturning(candidate),
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.validated).toHaveLength(0);
    expect(evolve.rejected.map((p) => p.id)).toEqual(["protected"]);
    expect("humanRuling" in evolve).toBe(false);
  });

  it("a requiresHumanRuling protected proposal stops in the human ruling bucket", () => {
    const candidate = proposal({
      id: "human",
      touchedSurfaces: ["src/effect-tracker.ts"],
      requiresHumanRuling: true,
    });
    const loop = new RSILoop({
      observer: new Observer(),
      proposalGenerator: generatorReturning(candidate),
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.validated).toHaveLength(0);
    expect(evolve.rejected).toHaveLength(0);
    expect(evolve.humanRuling?.map((p) => p.id)).toEqual(["human"]);

    // P2 (Edith §7.1): the human-ruling branch never reaches saveBaseline, so
    // checkRegression must see no preSnapshot. Explicit assertion guards against
    // a future silent move of saveBaseline ahead of the routing branch.
    const state = loop._autoRollback.checkRegression(candidate, {
      healthScore: 0.5,
      coverageScore: 0.5,
      performanceScore: 0.5,
    });
    expect(state.preSnapshot).toEqual({});
  });

  it("a validated proposal does save a baseline (control for the P2 assertion)", () => {
    const candidate = proposal({ id: "plain-baseline" });
    const loop = new RSILoop({
      observer: new Observer(),
      proposalGenerator: generatorReturning(candidate),
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.validated.map((p) => p.id)).toEqual(["plain-baseline"]);

    const state = loop._autoRollback.checkRegression(candidate, {
      healthScore: 0.5,
      coverageScore: 0.5,
      performanceScore: 0.5,
    });
    expect(state.preSnapshot).toEqual({
      healthScore: 0.5,
      coverageScore: 0.5,
      performanceScore: 0.5,
    });
  });

  it("an untouched proposal still validates (zero regression)", () => {
    const loop = new RSILoop({
      observer: new Observer(),
      proposalGenerator: generatorReturning(proposal({ id: "plain" })),
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.validated.map((p) => p.id)).toEqual(["plain"]);
    expect("humanRuling" in evolve).toBe(false);
  });
});
