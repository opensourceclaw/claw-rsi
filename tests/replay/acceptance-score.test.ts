/**
 * claw-rsi v6.5.0 — acceptance-side S′ source tests (ruling R4).
 * Covers: effect-delta aggregation (no fabrication of missing deltas) and the
 * design §3 three-state wake-up matrix (unsourced / DESIGN / resample-model /
 * observed), where only an observed δ clears `degraded`.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { aggregateAppliedScore, evaluateAcceptanceNoiseFloor } from "../../src/replay/acceptance-score.js";
import { appendCalibrationRecord } from "../../src/replay/calibration-ledger.js";
import {
  NOISE_FLOOR_REASON_RESAMPLE_MODEL,
  NOISE_FLOOR_REASON_UNCALIBRATED,
  NOISE_FLOOR_REASON_UNSOURCED,
} from "../../src/evolution/selection_gates.js";
import type { HistoryRecord } from "../../src/history-store.js";

let workspace: string;

beforeEach(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-acc-"));
});

afterEach(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

function applied(id: string, delta: Record<string, number> | null, effect: "improved" | "neutral" | "regressed" = "improved"): HistoryRecord {
  return {
    proposalId: id,
    title: `P ${id}`,
    targetModule: "mem",
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: delta === null
      ? null
      : { proposalId: id, beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 1, effect, delta },
    addedToQueueAt: 1,
    appliedAt: 1,
    verifiedAt: null,
    recordedAt: 1,
  };
}

describe("aggregateAppliedScore", () => {
  it("no measurable delta ⇒ null (no source)", () => {
    expect(aggregateAppliedScore([applied("p1", null)])).toBeNull();
    expect(aggregateAppliedScore([applied("p1", {})])).toBeNull();
    expect(aggregateAppliedScore([])).toBeNull();
  });

  it("means the primary-key deltas across applied records", () => {
    const score = aggregateAppliedScore([applied("p1", { healthScore: 0.4 }), applied("p2", { healthScore: 0.6 })]);
    expect(score).toEqual({ sPrime: 0.5, deltaS: 0.5, samples: 2 });
  });

  it("does NOT fill a missing delta with 0 (no fabrication — null records excluded)", () => {
    const score = aggregateAppliedScore([applied("p1", { healthScore: 0.8 }), applied("p2", null), applied("p3", {})]);
    expect(score).toEqual({ sPrime: 0.8, deltaS: 0.8, samples: 1 });
  });
});

describe("three-state wake-up matrix (design §3)", () => {
  it("state ① no S′ source ⇒ UNSOURCED (degraded, fail-open)", () => {
    const gate = evaluateAcceptanceNoiseFloor({ records: [applied("p1", null)], costCaliber: "rsi-native", workspace });
    expect(gate.passed).toBe(true);
    expect(gate.degraded).toBe(true);
    expect(gate.reason).toBe(NOISE_FLOOR_REASON_UNSOURCED);
  });

  it("state ② S′ present + no calibration record ⇒ DESIGN δ, UNCALIBRATED (degraded)", () => {
    const gate = evaluateAcceptanceNoiseFloor({ records: [applied("p1", { healthScore: 0.5 })], costCaliber: "rsi-native", workspace });
    expect(gate.passed).toBe(true);
    expect(gate.degraded).toBe(true);
    expect(gate.reason).toBe(NOISE_FLOOR_REASON_UNCALIBRATED);
  });

  it("state ②′ S′ present + resample-model δ ⇒ RESAMPLE-MODEL (still degraded — synthetic ≠ observed)", () => {
    appendCalibrationRecord({
      calibrationSource: "resample-model",
      n: 1000,
      blockLength: 5,
      seedSet: 1,
      window: { size: 40 },
      blockSpread: 0.5,
      plainSpread: 0.4,
      deltaCalib: 0.5,
      costCaliber: "rsi-native",
      generatedAt: "2026-10-13T00:00:00.000Z",
    }, workspace);
    const gate = evaluateAcceptanceNoiseFloor({ records: [applied("p1", { healthScore: 0.5 })], costCaliber: "rsi-native", workspace });
    expect(gate.passed).toBe(true);
    expect(gate.degraded).toBe(true);
    expect(gate.reason).toBe(NOISE_FLOOR_REASON_RESAMPLE_MODEL);
  });

  it("state ③ S′ present + observed δ ⇒ judged (degraded:false — the only true wake-up)", () => {
    appendCalibrationRecord({
      calibrationSource: "observed",
      n: 1000,
      blockLength: 5,
      seedSet: 1,
      window: { size: 40 },
      blockSpread: 0.02,
      plainSpread: 0.02,
      deltaCalib: 0.02,
      costCaliber: "rsi-native",
      generatedAt: "2026-10-13T00:00:00.000Z",
    }, workspace);
    const gate = evaluateAcceptanceNoiseFloor({ records: [applied("p1", { healthScore: 0.5 })], costCaliber: "rsi-native", workspace });
    expect(gate.passed).toBe(true);
    expect(gate.degraded).toBe(false);
    expect(gate.reason).toBe("Noise floor passed.");
  });

  it("state ③ with an insufficient latest record falls back to DESIGN (degraded)", () => {
    appendCalibrationRecord({
      calibrationSource: "insufficient",
      n: 1000,
      blockLength: 5,
      seedSet: 1,
      window: { size: 40 },
      blockSpread: null,
      plainSpread: null,
      deltaCalib: null,
      costCaliber: "rsi-native",
      generatedAt: "2026-10-13T00:00:00.000Z",
    }, workspace);
    const gate = evaluateAcceptanceNoiseFloor({ records: [applied("p1", { healthScore: 0.5 })], costCaliber: "rsi-native", workspace });
    expect(gate.degraded).toBe(true);
    expect(gate.reason).toBe(NOISE_FLOOR_REASON_UNCALIBRATED);
  });
});
