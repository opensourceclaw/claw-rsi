/**
 * claw-rsi v6.5.0 — baseline-harness calibrator tests.
 * Covers: deterministic PRNG + resampling, byte-reproducibility (fixed seedSet),
 * variance direction (determined ⇒ 0, mixed ⇒ >0), conservative-max δ, and the
 * design §2.4 illegal-perturbation NEGATIVE assertions (β jitter / caliber
 * switching / input order produce NO noise).
 */

import { describe, it, expect } from "vitest";
import {
  CALIBRATION_SEED_DEFAULT,
  calibrateReplay,
  mulberry32,
  resampleBlock,
  resamplePlain,
} from "../../src/replay/calibrator.js";
import { evaluateReplay } from "../../src/replay/evaluator.js";
import type { AcceptanceCost } from "../../src/diagnostics/budget.js";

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
const history = (effects: Eff[]) => effects.map((e, i) => record(`p${i}`, e, i + 1));

function costRecord(cardId: string, cycles: number, attempts: number, tokens?: number): AcceptanceCost {
  return {
    cardId,
    cycles,
    attempts,
    ...(tokens !== undefined ? { tokens } : {}),
    recordedAt: "2026-09-17T00:00:00.000Z",
  };
}

const MIXED: Eff[] = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? "improved" : "regressed"));
const DETERMINED: Eff[] = Array.from({ length: 20 }, () => "improved");

describe("deterministic PRNG (inlined, zero-dependency)", () => {
  it("same seed ⇒ identical draw sequence", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect(Array.from({ length: 10 }, () => a())).toEqual(Array.from({ length: 10 }, () => b()));
  });

  it("different seeds diverge", () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe("bootstrap resampling", () => {
  it("plain resample is deterministic for a fixed rng", () => {
    const items = [1, 2, 3, 4, 5];
    expect(resamplePlain(items, mulberry32(7))).toEqual(resamplePlain(items, mulberry32(7)));
  });

  it("block resample preserves length and is deterministic", () => {
    const items = [1, 2, 3, 4, 5, 6, 7];
    const a = resampleBlock(items, 3, mulberry32(9));
    expect(a).toEqual(resampleBlock(items, 3, mulberry32(9)));
    expect(a).toHaveLength(items.length);
  });
});

describe("calibrateReplay — reproducibility (fixed seedSet)", () => {
  it("same input + same seedSet ⇒ byte-identical result", () => {
    const input = { records: history(MIXED), candidates: CANDIDATES, n: 200, seed: 123 };
    expect(JSON.stringify(calibrateReplay(input))).toBe(JSON.stringify(calibrateReplay(input)));
  });

  it("default seedSet is the fixed constant", () => {
    const r = calibrateReplay({ records: history(MIXED), candidates: CANDIDATES, n: 50 });
    expect(r.seedSet).toBe(CALIBRATION_SEED_DEFAULT);
    expect(r.calibrationSource).toBe("resample-model");
  });
});

describe("calibrateReplay — variance direction", () => {
  it("a determined history yields δ = 0 (no source of variation)", () => {
    expect(calibrateReplay({ records: history(DETERMINED), candidates: CANDIDATES, n: 200 }).deltaCalib).toBe(0);
  });

  it("a mixed history yields δ > 0 (legal resample variation)", () => {
    expect(calibrateReplay({ records: history(MIXED), candidates: CANDIDATES, n: 200 }).deltaCalib).toBeGreaterThan(0);
  });

  it("δ is the conservative max of block and plain spreads", () => {
    const r = calibrateReplay({ records: history(MIXED), candidates: CANDIDATES, n: 200 });
    expect(r.deltaCalib).toBe(Math.max(r.blockSpread.spread, r.plainSpread.spread));
  });
});

describe("illegal perturbations produce NO noise (design §2.4 negative assertions)", () => {
  it("input order is a no-op — evaluateReplay is order-invariant", () => {
    const recs = history(MIXED);
    const forward = evaluateReplay({ records: recs, candidates: CANDIDATES });
    const reversed = evaluateReplay({ records: [...recs].reverse(), candidates: CANDIDATES });
    expect(JSON.stringify(forward)).toBe(JSON.stringify(reversed));
  });

  it("β jitter is not a noise source — determined history stays δ = 0 under any β", () => {
    const a = calibrateReplay({ records: history(DETERMINED), candidates: CANDIDATES, n: 200, betas: { cost: 0.1, throughput: 0.05 } });
    const b = calibrateReplay({ records: history(DETERMINED), candidates: CANDIDATES, n: 200, betas: { cost: 0.9, throughput: 0.5 } });
    expect(a.deltaCalib).toBe(0);
    expect(b.deltaCalib).toBe(0);
  });

  it("β₁ (cost) does not enter the variance — δ identical across cost-β on a mixed history", () => {
    const a = calibrateReplay({ records: history(MIXED), candidates: CANDIDATES, n: 200, seed: 5, betas: { cost: 0.1, throughput: 0.05 } });
    const b = calibrateReplay({ records: history(MIXED), candidates: CANDIDATES, n: 200, seed: 5, betas: { cost: 0.9, throughput: 0.05 } });
    expect(a.deltaCalib).toBe(b.deltaCalib);
  });

  it("caliber switching is not a noise source — δ identical across calibers (cost is a constant offset)", () => {
    const hostTokens = [costRecord("c1", 1, 1, 100), costRecord("c2", 1, 1, 100)];
    const rsiNative = [costRecord("c1", 5, 5), costRecord("c2", 5, 5)];
    const a = calibrateReplay({ records: history(MIXED), candidates: CANDIDATES, n: 200, seed: 5, costRecords: hostTokens });
    const b = calibrateReplay({ records: history(MIXED), candidates: CANDIDATES, n: 200, seed: 5, costRecords: rsiNative });
    expect(a.deltaCalib).toBe(b.deltaCalib);
  });

  it("determined history stays δ = 0 regardless of cost caliber", () => {
    const hostTokens = [costRecord("c1", 1, 1, 100), costRecord("c2", 1, 1, 100)];
    const rsiNative = [costRecord("c1", 5, 5), costRecord("c2", 5, 5)];
    expect(calibrateReplay({ records: history(DETERMINED), candidates: CANDIDATES, n: 200, costRecords: hostTokens }).deltaCalib).toBe(0);
    expect(calibrateReplay({ records: history(DETERMINED), candidates: CANDIDATES, n: 200, costRecords: rsiNative }).deltaCalib).toBe(0);
  });
});
