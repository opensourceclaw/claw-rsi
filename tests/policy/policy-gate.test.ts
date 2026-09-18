/**
 * claw-rsi v6.0.0-rc.1 — meta-policy gate tests (task I-2/I-3/I-6; design §4).
 *
 * Decision-table rows #1–#10 are each hit by a constructed case. The expected
 * values come from design §4.3 (including the C-1 D-1 constructed example) —
 * never back-filled from implementation output.
 */

import { describe, it, expect } from "vitest";
import { evaluateReplay } from "../../src/replay/evaluator.js";
import type { ReplayCandidate, ReplayEvaluationReport } from "../../src/replay/evaluator.js";
import { DECISION_POINT_ID_LIST } from "../../src/replay/types.js";
import type { DecisionChoice, DecisionPointId } from "../../src/replay/types.js";
import { initialPolicy, policyIdOf } from "../../src/policy/policy-registry.js";
import { evaluatePolicyChange, reportHashOf } from "../../src/policy/policy-gate.js";
import type { PolicyGateInput } from "../../src/policy/policy-gate.js";
import type { PolicyVersionRecord } from "../../src/policy/policy-types.js";

// ── Fixtures ────────────────────────────────────────────────────────────────

function record(id: string, effect: "improved" | "neutral" | null, recordedAt = 1) {
  return {
    proposalId: id,
    title: `P ${id}`,
    targetModule: "mem",
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect:
      effect === null
        ? null
        : { proposalId: id, beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 1, effect, delta: {} },
    addedToQueueAt: 1,
    appliedAt: 1,
    verifiedAt: null,
    recordedAt,
  };
}

const zero = initialPolicy(1000);

function choicesWith(overrides: Partial<Record<DecisionPointId, DecisionChoice>>): DecisionChoice[] {
  return zero.choices.map((choice) => overrides[choice.decisionPoint] ?? choice);
}

/** Build a full gate input around a candidate choice set over fixed records. */
function setup(candidateChoices: DecisionChoice[], records: unknown[]) {
  const candidateId = policyIdOf(candidateChoices);
  const candidates: ReplayCandidate[] = [
    { candidateId: zero.id, strategies: zero.choices },
    { candidateId, strategies: candidateChoices },
  ];
  const report = evaluateReplay({ records, candidates, currentCandidateId: zero.id });
  const candidate: PolicyVersionRecord = {
    id: candidateId,
    choices: candidateChoices,
    parentId: zero.id,
    derivedFrom: "replay-selection",
    createdAt: 2000,
    status: "proposed",
    gate: null,
    evidence: { reportHash: reportHashOf(report) },
    baseline: { v: 0.3 },
  };
  const input: PolicyGateInput = {
    candidate,
    currentPolicyId: zero.id,
    versions: [zero, candidate],
    report,
    candidates,
    records,
    baseline: { v: 0.3 },
  };
  return { candidate, candidates, input, report };
}

const THREE = [record("a", "improved", 1), record("b", "neutral", 2), record("c", "neutral", 3)];
const FIVE = [record("a", "improved", 1), record("b", "improved", 2), record("c", "neutral", 3), record("d", "neutral", 4), record("e", "neutral", 5)];

const biggerBatch = choicesWith({ "proposal-selection": { decisionPoint: "proposal-selection", maxPerCycle: 10 } });
const smallerBatch = choicesWith({ "proposal-selection": { decisionPoint: "proposal-selection", maxPerCycle: 2 } });
const weightsChanged = choicesWith({
  "scoring-weights": {
    decisionPoint: "scoring-weights",
    effort: { tune: 0.9, add: 0.6, remove: 0.5, replace: 0.3, disable: 0.7 },
    risk: { low: 0.9, medium: 0.5, high: 0.2 },
    regressionPenalty: 0.9,
  },
});

// ── Decision table #1–#10 ───────────────────────────────────────────────────

describe("decision table rows (I-3)", () => {
  it("#1 lineage broken: unknown parent → rejected", () => {
    const { input } = setup(biggerBatch, THREE);
    const verdict = evaluatePolicyChange({ ...input, candidate: { ...input.candidate, parentId: "π:deadbeefdeadbeef" } });
    expect(verdict.decision).toBe("rejected");
    expect(verdict.reasons.some((r) => r.startsWith("#1"))).toBe(true);
    expect(verdict.pieces.lineage.ok).toBe(false);
  });

  it("#1 lineage root candidate (parentId null) → rejected", () => {
    const { input } = setup(biggerBatch, THREE);
    const verdict = evaluatePolicyChange({ ...input, candidate: { ...input.candidate, parentId: null } });
    expect(verdict.reasons.some((r) => r.startsWith("#1"))).toBe(true);
  });

  it("#1 lineage cycle → rejected", () => {
    const { input } = setup(biggerBatch, THREE);
    const cyclicA: PolicyVersionRecord = { ...zero, id: "π:aaaaaaaaaaaaaaaa", parentId: "π:bbbbbbbbbbbbbbbb" };
    const cyclicB: PolicyVersionRecord = { ...zero, id: "π:bbbbbbbbbbbbbbbb", parentId: "π:aaaaaaaaaaaaaaaa" };
    const verdict = evaluatePolicyChange({
      ...input,
      versions: [cyclicA, cyclicB],
      candidate: { ...input.candidate, parentId: cyclicA.id },
    });
    expect(verdict.decision).toBe("rejected");
    expect(verdict.pieces.lineage.reason).toContain("cycle");
  });

  it("#2 evidence missing / not reproducible / report mismatch → rejected", () => {
    const { input } = setup(biggerBatch, THREE);

    const noEvidence = evaluatePolicyChange({ ...input, candidate: { ...input.candidate, evidence: null } });
    expect(noEvidence.reasons.some((r) => r.startsWith("#2"))).toBe(true);

    const wrongHash = evaluatePolicyChange({
      ...input,
      candidate: { ...input.candidate, evidence: { reportHash: "deadbeef".padEnd(64, "0") } },
    });
    expect(wrongHash.pieces.evidence.recomputable).toBe(false);

    const tampered = evaluatePolicyChange({
      ...input,
      report: { ...input.report, terms: { ...input.report.terms, quality: { ...input.report.terms.quality, value: 0.9 } } },
    });
    expect(tampered.pieces.evidence.recomputable).toBe(true);
    expect(tampered.pieces.evidence.reason).toContain("does not match the stated evidence hash");
  });

  it("#3 rollback point missing → rejected", () => {
    const { input } = setup(biggerBatch, THREE);
    const verdict = evaluatePolicyChange({ ...input, baseline: null });
    expect(verdict.decision).toBe("rejected");
    expect(verdict.reasons.some((r) => r.startsWith("#3"))).toBe(true);
  });

  it("#4 not comparable: candidate row missing from the report → requires-human-review (never a pass)", () => {
    const { candidate, candidates, input, report } = setup(biggerBatch, THREE);
    const currentOnly = { ...report, candidates: report.candidates.filter((c) => c.candidateId === zero.id) };
    const verdict = evaluatePolicyChange({
      ...input,
      report: currentOnly,
      candidates: candidates.filter((c) => c.candidateId === zero.id),
      candidate: { ...candidate, evidence: { reportHash: reportHashOf(currentOnly) } },
    });
    expect(verdict.decision).not.toBe("admissible");
    expect(verdict.reasons.some((r) => r.startsWith("#4"))).toBe(true);
  });

  it("#5 non-replayable diff (scoring-weights) → flagged unverifiable + requires-human-review", () => {
    const { input } = setup(weightsChanged, THREE);
    const verdict = evaluatePolicyChange(input);
    expect(verdict.pieces.nonDegradation.unverifiableByReplay).toEqual(["scoring-weights"]);
    expect(verdict.reasons.some((r) => r.startsWith("#5"))).toBe(true);
    expect(verdict.decision).toBe("requires-human-review");
  });

  it("#6 no effect evidence (n_eval = 0) → rejected (hard)", () => {
    const { input, report } = setup(biggerBatch, [record("a", null, 1), record("b", null, 2)]);
    expect(report.terms.quality.evaluated).toBe(0);
    const verdict = evaluatePolicyChange(input);
    expect(verdict.decision).toBe("rejected");
    expect(verdict.reasons.some((r) => r.startsWith("#6"))).toBe(true);
  });

  it("#7 C-1 D-1 constructed example: 3 records, 1 effect:null → n_eval=2, n_raw=3 → #7 only", () => {
    const records = [record("a", "improved", 1), record("b", "neutral", 2), record("c", null, 3)];
    const { input, report } = setup(biggerBatch, records);
    expect(report.terms.quality.evaluated).toBe(2);
    expect(report.terms.quality.excluded).toBe(1);

    const verdict = evaluatePolicyChange(input);
    expect(verdict.pieces.nonDegradation.sampleAdequacy).toBe("uncalibrated");
    expect(verdict.decision).toBe("requires-human-review");
    expect(verdict.reasons).toHaveLength(1);
    expect(verdict.reasons[0].startsWith("#7")).toBe(true);
  });

  it("#8 negative delta (smaller batch → more rounds) → rejected", () => {
    const { input } = setup(smallerBatch, FIVE);
    const verdict = evaluatePolicyChange(input);
    expect(verdict.pieces.nonDegradation.deltaVsCurrent).toBeLessThan(0);
    expect(verdict.decision).toBe("rejected");
    expect(verdict.reasons.some((r) => r.startsWith("#8"))).toBe(true);
  });

  it("#9 positive delta relying on β terms → provisional + requires-human-review", () => {
    const { input } = setup(biggerBatch, FIVE);
    const verdict = evaluatePolicyChange(input);
    expect(verdict.pieces.nonDegradation.deltaVsCurrent).toBeGreaterThan(0);
    expect(verdict.pieces.nonDegradation.betaFreeMargin).toBe(0);
    expect(verdict.pieces.nonDegradation.provisional).toBe(true);
    expect(verdict.reasons.some((r) => r.startsWith("#9"))).toBe(true);
    expect(verdict.decision).toBe("requires-human-review");
  });

  it("#10 admissible precondition: all pieces clear with delta >= 0 → only #7 remains (see note)", () => {
    // While sample-adequacy thresholds are UNcalibrated (registered pending, values
    // deliberately not invented), row #7 always fires for any evaluable change —
    // row #10 (admissible) is structurally UNREACHABLE today. This case pins the
    // #10 precondition: four pieces all ok + delta >= 0 + β-free, with #7 as the
    // sole blocker. Reachability of #10 returns only after calibration is
    // registered through the rc governance gate.
    const { input } = setup(biggerBatch, THREE); // delta = 0, β-free margin = 0
    const verdict = evaluatePolicyChange(input);
    expect(verdict.pieces.lineage.ok).toBe(true);
    expect(verdict.pieces.evidence.ok).toBe(true);
    expect(verdict.pieces.rollbackPoint.ok).toBe(true);
    expect(verdict.pieces.nonDegradation.comparable).toBe(true);
    expect(verdict.pieces.nonDegradation.deltaVsCurrent).toBe(0);
    expect(verdict.pieces.nonDegradation.unverifiableByReplay).toEqual([]);
    expect(verdict.pieces.nonDegradation.provisional).toBe(false);
    expect(verdict.reasons.map((r) => r.slice(0, 2))).toEqual(["#7"]);
    expect(verdict.decision).toBe("requires-human-review");
  });
});

// ── R-1 regression (code-review 2026-09-18) ────────────────────────────────

describe("R-1 — malformed nested payloads never crash the gate", () => {
  const malformedWeights = {
    decisionPoint: "scoring-weights",
    effort: { tune: 1 }, // missing add/remove/replace/disable → NaN at canonicalization
    risk: { low: 0.9, medium: 0.5, high: 0.2 },
    regressionPenalty: 0.5,
  } as unknown as DecisionChoice;

  it("candidate payload passes isDecisionChoice but fails canonicalization → #1 rejected (not a throw)", () => {
    const { input, report } = setup(biggerBatch, THREE);
    const rogue: PolicyVersionRecord = {
      ...input.candidate,
      id: "π:0000000000000000",
      choices: choicesWith({ "scoring-weights": malformedWeights }),
      evidence: { reportHash: reportHashOf(report) },
    };
    let verdict: ReturnType<typeof evaluatePolicyChange> | undefined;
    expect(() => {
      verdict = evaluatePolicyChange({ ...input, candidate: rogue });
    }).not.toThrow();
    expect(verdict?.decision).toBe("rejected");
    expect(verdict?.pieces.lineage.ok).toBe(false);
    expect(verdict?.reasons.some((r) => r.startsWith("#1") && r.includes("canonicalization failed"))).toBe(true);
  });

  it("malformed CURRENT policy → #4 (diff not computable → review), never a crash", () => {
    const { input } = setup(biggerBatch, THREE);
    const brokenCurrent: PolicyVersionRecord = {
      ...zero,
      choices: choicesWith({ "scoring-weights": malformedWeights }),
    };
    let verdict: ReturnType<typeof evaluatePolicyChange> | undefined;
    expect(() => {
      verdict = evaluatePolicyChange({ ...input, versions: [brokenCurrent, input.candidate] });
    }).not.toThrow();
    expect(verdict?.decision).toBe("requires-human-review");
    expect(verdict?.pieces.nonDegradation.comparable).toBe(false);
    expect(
      verdict?.reasons.some((r) => r.startsWith("#4") && r.includes("malformed nested payload")),
    ).toBe(true);
  });
});

// ── B7 container-level entry guard (Edith STOP 2026-09-18) ──────────────────

describe("B7 — container-level malformed choices never crash the gate", () => {
  const containers: Array<[string, unknown]> = [
    ["null", null],
    ["undefined", undefined],
    ["number", 42],
    ["plain object", {}],
  ];

  for (const [label, container] of containers) {
    it(`candidate.choices = ${label} → #1 rejected (not a throw)`, () => {
      const { input } = setup(biggerBatch, THREE);
      const rogue: PolicyVersionRecord = {
        ...input.candidate,
        id: "π:0000000000000000",
        choices: container as DecisionChoice[],
      };
      let verdict: ReturnType<typeof evaluatePolicyChange> | undefined;
      expect(() => {
        verdict = evaluatePolicyChange({ ...input, candidate: rogue });
      }).not.toThrow();
      expect(verdict?.decision).toBe("rejected");
      expect(verdict?.reasons.some((r) => r.startsWith("#1") && r.includes("not an array"))).toBe(true);
    });

    it(`current policy choices = ${label} → #4 review (not a throw)`, () => {
      const { input } = setup(biggerBatch, THREE);
      const brokenCurrent: PolicyVersionRecord = { ...zero, choices: container as DecisionChoice[] };
      let verdict: ReturnType<typeof evaluatePolicyChange> | undefined;
      expect(() => {
        verdict = evaluatePolicyChange({ ...input, versions: [brokenCurrent, input.candidate] });
      }).not.toThrow();
      expect(verdict?.decision).toBe("requires-human-review");
      expect(
        verdict?.reasons.some((r) => r.startsWith("#4") && r.includes("malformed nested payload")),
      ).toBe(true);
    });
  }
});

// ── I-2 whitelist ───────────────────────────────────────────────────────────

describe("I-2 — reportHash whitelist", () => {
  const { report } = setup(biggerBatch, THREE);

  it("report-only fields (bestCandidateId, warnings) do NOT change the hash", () => {
    expect(reportHashOf({ ...report, bestCandidateId: "π:zzzzzzzzzzzzzzzz" })).toBe(reportHashOf(report));
    expect(reportHashOf({ ...report, warnings: ["extra"] })).toBe(reportHashOf(report));
  });

  it("core fields (terms / deltaVsCurrent / candidates) DO change the hash", () => {
    const base = reportHashOf(report);
    expect(reportHashOf({ ...report, terms: { ...report.terms, quality: { ...report.terms.quality, value: 0.9 } } })).not.toBe(base);
    expect(reportHashOf({ ...report, deltaVsCurrent: 42 })).not.toBe(base);
    const mutatedCandidates = report.candidates.map((c, i) => (i === 0 ? { ...c, v: 99 } : c));
    expect(reportHashOf({ ...report, candidates: mutatedCandidates })).not.toBe(base);
  });

  it("same inputs recomputed → identical hash (reproducible evidence)", () => {
    const recomputed = evaluateReplay({
      records: THREE,
      candidates: [
        { candidateId: zero.id, strategies: zero.choices },
        { candidateId: report.candidates[1].candidateId, strategies: biggerBatch },
      ],
      currentCandidateId: zero.id,
    });
    expect(reportHashOf(recomputed)).toBe(reportHashOf(report));
  });
});

// ── Structural sanity ───────────────────────────────────────────────────────

describe("verdict structure", () => {
  it("populates all four pieces with the lineage chain to π⁰", () => {
    const { input } = setup(biggerBatch, THREE);
    const verdict = evaluatePolicyChange(input);
    expect(verdict.policyId).toBe(input.candidate.id);
    expect(verdict.pieces.lineage.chain).toEqual([input.candidate.id, zero.id]);
    expect(verdict.pieces.evidence.reportHash).toBe(input.candidate.evidence?.reportHash);
    expect(verdict.pieces.rollbackPoint.baseline).toEqual({ v: 0.3 });
    expect(verdict.pieces.nonDegradation.sampleAdequacy).toBe("uncalibrated");
  });

  it("every reason is tagged with its decision-table row", () => {
    const { input } = setup(weightsChanged, THREE);
    const verdict = evaluatePolicyChange({ ...input, baseline: null });
    expect(verdict.reasons.length).toBeGreaterThanOrEqual(2);
    for (const reason of verdict.reasons) {
      expect(reason).toMatch(/^#\d+ /);
    }
  });
});
