/**
 * claw-rsi v6.0.0-rc.1 — policy report tests (task I-4; design §6 / C-4).
 * Machine-checkable honesty markers; [not-wired] is mandatory for every adopted
 * version and structurally cannot be turned off.
 */

import { describe, it, expect } from "vitest";
import { evaluateReplay } from "../../src/replay/evaluator.js";
import type { ReplayCandidate } from "../../src/replay/evaluator.js";
import { initialPolicy, policyIdOf } from "../../src/policy/policy-registry.js";
import { evaluatePolicyChange, reportHashOf } from "../../src/policy/policy-gate.js";
import { renderPolicyReport } from "../../src/policy/policy-report.js";
import type { PolicyVersionRecord } from "../../src/policy/policy-types.js";
import type { DecisionChoice } from "../../src/replay/types.js";

function record(id: string, effect: "improved" | "neutral") {
  return {
    proposalId: id,
    title: `P ${id}`,
    targetModule: "mem",
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: { proposalId: id, beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 1, effect, delta: {} },
    addedToQueueAt: 1,
    appliedAt: 1,
    verifiedAt: null,
    recordedAt: 1,
  };
}

const RECORDS = [record("a", "improved"), record("b", "neutral"), record("c", "neutral")];
const zero = initialPolicy(1000);

function gatedCandidate(point: "proposal-selection" | "scoring-weights", status: PolicyVersionRecord["status"]) {
  const choices =
    point === "proposal-selection"
      ? zero.choices.map((c) => (c.decisionPoint === "proposal-selection" ? { ...c, maxPerCycle: 10 } : c))
      : zero.choices.map((c) =>
          c.decisionPoint === "scoring-weights" ? { ...c, regressionPenalty: 0.9 } : c,
        );
  const candidates: ReplayCandidate[] = [
    { candidateId: zero.id, strategies: zero.choices },
    { candidateId: policyIdOf(choices), strategies: choices },
  ];
  const report = evaluateReplay({ records: RECORDS, candidates, currentCandidateId: zero.id });
  const candidate: PolicyVersionRecord = {
    id: policyIdOf(choices),
    choices,
    parentId: zero.id,
    derivedFrom: "replay-selection",
    createdAt: 2001,
    status,
    gate: null,
    evidence: { reportHash: reportHashOf(report) },
    baseline: { v: 0.3 },
  };
  const verdict = evaluatePolicyChange({
    candidate,
    currentPolicyId: zero.id,
    versions: [zero, candidate],
    report,
    candidates,
    records: RECORDS,
    baseline: { v: 0.3 },
  });
  return { ...candidate, gate: verdict };
}

describe("renderPolicyReport (design §6)", () => {
  const adopted = gatedCandidate("proposal-selection", "adopted");
  const weightsReview = gatedCandidate("scoring-weights", "proposed");
  const versions = [zero, adopted, weightsReview];

  it("marks every adopted version with [not-wired] and counts match (I-4)", () => {
    const report = renderPolicyReport({ versions, currentPolicyId: adopted.id });
    const adoptedCount = versions.filter((v) => v.status === "adopted").length;
    expect(adoptedCount).toBe(2); // π⁰ + adopted — both adopted
    expect(report.markers.notWired).toBe(adoptedCount);
    const tokenCount = [...report.text.matchAll(/\[not-wired\]/g)].length;
    expect(tokenCount).toBe(adoptedCount);
    expect(report.text).toContain("NOT consumed by the runtime loop");
  });

  it("surfaces uncalibrated-sample and unverifiable-by-replay annotations (machine-checkable)", () => {
    const report = renderPolicyReport({ versions, currentPolicyId: adopted.id });
    expect(report.markers.uncalibratedSample).toBe(2); // both gated versions carry #7
    expect(report.markers.unverifiableByReplay).toBe(1); // only the scoring-weights variant
    expect(report.text).toContain("[uncalibrated-sample]");
    expect(report.text).toContain("[unverifiable-by-replay]");
    expect(report.markers.provisional).toBe(0); // delta = 0 case, no β reliance
    expect(report.markers.insufficientSample).toBe(0);
  });

  it("[not-wired] cannot be turned off: no switch exists and stray input flags are inert (C-4)", () => {
    // PolicyReportInput has no toggle field by type; a rogue runtime property must
    // not change the output (defense against a future "disableNotWired" being added).
    const baseline = renderPolicyReport({ versions, currentPolicyId: adopted.id });
    const withRogueFlag = renderPolicyReport({
      versions,
      currentPolicyId: adopted.id,
      disableNotWired: true,
    } as never);
    expect(withRogueFlag.markers.notWired).toBe(baseline.markers.notWired);
    expect(withRogueFlag.text).toContain("[not-wired]");
    expect(withRogueFlag.text.replace(/disableNotWired[^\n]*/g, "")).toBe(baseline.text);
  });

  it("renders diffs vs parent, ordering by createdAt, and the current marker", () => {
    const report = renderPolicyReport({ versions, currentPolicyId: adopted.id });
    expect(report.text).toContain(`${adopted.id} (current) status=adopted`);
    expect(report.text).toContain(`changed vs parent ${zero.id}: proposal-selection`);
    expect(report.text).toContain("derived: initial-default | parent: none");
    const idxZero = report.text.indexOf(zero.id);
    const idxAdopted = report.text.indexOf(`${adopted.id} (current)`);
    expect(idxZero).toBeLessThan(idxAdopted); // createdAt ascending
  });

  it("malformed nested payload in a parent degrades the diff line, never throws (R-1 class)", () => {
    const malformedParent: PolicyVersionRecord = {
      ...zero,
      choices: zero.choices.map((c) =>
        c.decisionPoint === "scoring-weights"
          ? ({
              decisionPoint: "scoring-weights",
              effort: { tune: 1 }, // missing nested keys → NaN at canonicalization
              risk: c.risk,
              regressionPenalty: c.regressionPenalty,
            } as unknown as DecisionChoice)
          : c,
      ),
    };
    let report!: ReturnType<typeof renderPolicyReport>;
    expect(() => {
      report = renderPolicyReport({ versions: [malformedParent, weightsReview], currentPolicyId: null });
    }).not.toThrow();
    expect(report.text).toContain(`diff vs parent ${zero.id} not computable (malformed nested payload)`);
  });

  // B7 (Edith STOP 2026-09-18): container-level malformed choices on the
  // report face — render must degrade to the honest diff line, never throw.
  const containers: Array<[string, unknown]> = [
    ["null", null],
    ["undefined", undefined],
    ["number", 42],
    ["plain object", {}],
  ];
  for (const [label, container] of containers) {
    it(`version.choices = ${label} → renders with honest diff line (not a throw)`, () => {
      const broken: PolicyVersionRecord = {
        ...zero,
        id: "π:0000000000000000",
        parentId: zero.id,
        choices: container as DecisionChoice[],
        createdAt: 2002,
        status: "proposed",
        gate: null,
        evidence: null,
        baseline: null,
      };
      let report!: ReturnType<typeof renderPolicyReport>;
      expect(() => {
        report = renderPolicyReport({ versions: [zero, broken], currentPolicyId: zero.id });
      }).not.toThrow();
      expect(report.text).toContain(`diff vs parent ${zero.id} not computable`);
    });
  }

  it("empty input degrades to a header-only report with zero markers", () => {
    const report = renderPolicyReport({ versions: [], currentPolicyId: null });
    expect(report.markers).toEqual({
      notWired: 0,
      provisional: 0,
      uncalibratedSample: 0,
      insufficientSample: 0,
      unverifiableByReplay: 0,
    });
    expect(report.text).toContain("current: none");
  });
});
