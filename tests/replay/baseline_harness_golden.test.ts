/**
 * claw-rsi v6.5.0 — baseline-harness golden / determinism anchor.
 * The harness is ADDITIVE (optional δ/source params default to the DESIGN
 * constant): with no calibration record the noise floor gate is byte-identical
 * to E3/v6.4.0. The pure replay evaluator stays the deterministic regression
 * anchor (§1.1 — same input ⇒ variance 0).
 */

import { describe, it, expect } from "vitest";
import { evaluateReplay } from "../../src/replay/evaluator.js";
import {
  NOISE_FLOOR_REASON_UNCALIBRATED,
  NOISE_FLOOR_REASON_UNSOURCED,
  evaluateSelectionGates,
  noiseFloorGate,
} from "../../src/evolution/selection_gates.js";

type Eff = "improved" | "neutral" | "regressed";

function record(id: string, effect: Eff, recordedAt = 1) {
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
    recordedAt,
  };
}

const CANDIDATES = [{ candidateId: "current" }];

describe("baseline harness — OFF is byte-identical to E3/v6.4.0", () => {
  it("noiseFloorGate via the E3 two-arg call is unchanged (UNCALIBRATED, never RESAMPLE-MODEL)", () => {
    expect(noiseFloorGate(0.5)).toEqual({
      gate: "noiseFloor",
      passed: true,
      reason: NOISE_FLOOR_REASON_UNCALIBRATED,
      degraded: true,
    });
  });

  it("noiseFloorGate with no S′ is UNSOURCED (unchanged)", () => {
    expect(noiseFloorGate(undefined)).toEqual({
      gate: "noiseFloor",
      passed: true,
      reason: NOISE_FLOOR_REASON_UNSOURCED,
      degraded: true,
    });
  });

  it("evaluateSelectionGates without δ/source keeps the E3 three-gate shape", () => {
    const gates = evaluateSelectionGates({ component: "memory" });
    expect(gates.map((g) => g.gate)).toEqual(["noiseFloor", "shaping", "cost"]);
    // no S′ source in E3 ⇒ UNSOURCED (never RESAMPLE-MODEL — that needs a δ record + S′)
    expect(gates[0].reason).toBe(NOISE_FLOOR_REASON_UNSOURCED);
  });
});

describe("determinism anchor (variance 0) — regression lock", () => {
  const records = [record("p1", "improved"), record("p2", "regressed"), record("p3", "neutral")];

  it("same input twice ⇒ byte-identical report", () => {
    expect(JSON.stringify(evaluateReplay({ records, candidates: CANDIDATES }))).toBe(
      JSON.stringify(evaluateReplay({ records, candidates: CANDIDATES })),
    );
  });

  it("n=50 identical evaluations ⇒ one distinct V vector (variance 0)", () => {
    const seen = new Set(
      Array.from({ length: 50 }, () =>
        JSON.stringify(evaluateReplay({ records, candidates: CANDIDATES }).candidates.map((c) => c.v)),
      ),
    );
    expect(seen.size).toBe(1);
  });
});
