// claw-rsi — probe-contrast P4: scorer formCost + validator form contract
import { describe, it, expect } from "vitest";
import {
  ProposalScorer,
  FORM_COST_MAP,
  FORM_COST_NEUTRAL,
} from "../src/proposal-scorer";
import {
  ProposalValidator,
  FORM_CONTRACT_REASON_TRIGGER,
  FORM_CONTRACT_REASON_TEMPLATE,
  FORM_CONTRACT_REASON_SCRIPT,
} from "../src/evolution/proposal_validator";
import type { EvoProposal, ProposalForm } from "../src/evolution/types";

function proposal(over: Partial<EvoProposal> = {}): EvoProposal {
  return {
    id: "p1",
    title: "Test",
    targetModule: "mem",
    action: "tune",
    currentValue: 0.5,
    expectedValue: 0.8,
    risk: "low",
    rationale: "a sufficiently long rationale for the plausibility gate",
    createdAt: 0,
    ...over,
  };
}

const scorer = new ProposalScorer();
const validator = new ProposalValidator({ governanceEnabled: false });

describe("probe-contrast P4 — scorer formCost", () => {
  it("neutral (no form) ⇒ legacy score unchanged", () => {
    const s = scorer.score(proposal());
    expect(s.formCost).toBe(FORM_COST_NEUTRAL);
    expect(s.score).toBeCloseTo(s.impact * s.effort * s.risk, 3);
  });

  it("T-FORM: equal gain ⇒ always-on prose scores below on-demand forms", () => {
    const base = { currentValue: 0.5, expectedValue: 0.8, action: "tune" as const, risk: "low" as const };
    const alwaysOn = scorer.score(proposal({ ...base, form: "always-on-prose" }));
    const onDemand: ProposalForm[] = ["skill", "script", "subagent", "plugin-hook"];
    for (const form of onDemand) {
      const s = scorer.score(proposal({ ...base, form }));
      // Lower standing cost ⇒ higher score, so always-on ranks below on-demand.
      expect(s.score).toBeGreaterThan(alwaysOn.score);
    }
    // Cost ordering: always-on is the costliest.
    expect(FORM_COST_MAP["always-on-prose"]).toBeGreaterThan(FORM_COST_MAP.skill);
    expect(FORM_COST_MAP.skill).toBeGreaterThan(FORM_COST_MAP.script);
    expect(FORM_COST_MAP.script).toBeGreaterThan(FORM_COST_MAP.subagent);
    expect(FORM_COST_MAP.subagent).toBeGreaterThan(FORM_COST_MAP["plugin-hook"]);
  });

  it("rank orders a cheaper form above a costlier one at equal gain", () => {
    const ranked = scorer.rank([
      proposal({ id: "prose", form: "always-on-prose" }),
      proposal({ id: "hook", form: "plugin-hook" }),
    ]);
    expect(ranked[0]?.proposalId).toBe("hook");
  });
});

describe("probe-contrast P4 — validator form contract (three hard-reject rules)", () => {
  const opts = { formContractEnabled: true };

  it("OFF by default ⇒ no formContract gate in gates[]", () => {
    const r = validator.validate(proposal({ form: "skill" }));
    expect(r.gates.some((g) => g.gate === "formContract")).toBe(false);
  });

  it("legacy proposal (no form/scripts) ⇒ gate passes, all segments degraded", () => {
    const r = validator.validate(proposal(), opts);
    const gate = r.gates.find((g) => g.gate === "formContract")!;
    expect(gate.passed).toBe(true);
    expect(gate.degraded).toBe(true);
    expect(gate.segments?.every((s) => s.status === "skipped-degraded")).toBe(true);
  });

  it("rule 1: an on-demand form with no trigger line is rejected", () => {
    const r = validator.validate(proposal({ form: "skill" }), opts);
    const gate = r.gates.find((g) => g.gate === "formContract")!;
    expect(gate.passed).toBe(false);
    expect(gate.reason).toContain(FORM_CONTRACT_REASON_TRIGGER);
    // Same proposal WITH a trigger line passes.
    const ok = validator.validate(proposal({ form: "skill", triggerLine: "on: file glob **/*.ts" }), opts);
    expect(ok.gates.find((g) => g.gate === "formContract")?.passed).toBe(true);
  });

  it("rule 2: an always-on directive carrying a template placeholder is rejected", () => {
    const r = validator.validate(
      proposal({ form: "always-on-prose", rationale: "Always inject: read {{file}} before editing." }),
      opts,
    );
    const gate = r.gates.find((g) => g.gate === "formContract")!;
    expect(gate.passed).toBe(false);
    expect(gate.reason).toContain(FORM_CONTRACT_REASON_TEMPLATE);
    // A constant directive (no placeholder) passes.
    const ok = validator.validate(
      proposal({ form: "always-on-prose", rationale: "Always prefer explicit return types." }),
      opts,
    );
    expect(ok.gates.find((g) => g.gate === "formContract")?.passed).toBe(true);
  });

  it("rule 3: a referenced script that was not attached is rejected", () => {
    const r = validator.validate(
      proposal({ form: "script", triggerLine: "on: save", referencedScripts: ["a.sh", "b.sh"], attachedScripts: ["a.sh"] }),
      opts,
    );
    const gate = r.gates.find((g) => g.gate === "formContract")!;
    expect(gate.passed).toBe(false);
    expect(gate.reason).toContain(FORM_CONTRACT_REASON_SCRIPT);
    // All referenced scripts attached ⇒ passes.
    const ok = validator.validate(
      proposal({ form: "script", triggerLine: "on: save", referencedScripts: ["a.sh"], attachedScripts: ["a.sh"] }),
      opts,
    );
    expect(ok.gates.find((g) => g.gate === "formContract")?.passed).toBe(true);
  });
});
