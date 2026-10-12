import { describe, it, expect } from "vitest";

import {
  SELECTION_S_STAR,
  NOISE_FLOOR_DELTA,
  NOISE_FLOOR_REASON_UNSOURCED,
  NOISE_FLOOR_REASON_UNCALIBRATED,
  NOISE_FLOOR_REASON_BELOW,
  noiseFloorGate,
} from "../src/evolution/selection_gates";

// ── δ calibration protocol (design §2.2, ruling R3) ─────────────────────────
//
// There is no live baseline harness today (design §1.4), so δ ships as a DESIGN
// constant, NOT a measured value. The gate uses that constant and marks its
// verdict `uncalibrated` (degraded) until a calibration record exists. This file
// pins the protocol seam — no fabricated δ value is ever produced.

describe("E3 noise floor — δ calibration protocol", () => {
  it("δ is a DESIGN constant in the constant face (ruling R3)", () => {
    expect(NOISE_FLOOR_DELTA).toBe(0.02);
    expect(SELECTION_S_STAR).toBe(0);
  });

  it("no S′ source ⇒ gate degrades (fail-open, never fabricates a score)", () => {
    const g = noiseFloorGate(undefined);
    expect(g).toMatchObject({ gate: "noiseFloor", passed: true, degraded: true });
    expect(g.reason).toBe(NOISE_FLOOR_REASON_UNSOURCED);
    expect(noiseFloorGate(null).reason).toBe(NOISE_FLOOR_REASON_UNSOURCED);
  });

  it("no calibration record ⇒ verdict produced but marked uncalibrated/degraded", () => {
    const above = noiseFloorGate(0.5, false);
    expect(above.passed).toBe(true);
    expect(above.degraded).toBe(true);
    expect(above.reason).toBe(NOISE_FLOOR_REASON_UNCALIBRATED);

    const below = noiseFloorGate(-0.5, false);
    expect(below.passed).toBe(false);
    expect(below.reason).toBe(NOISE_FLOOR_REASON_BELOW);
    expect(below.degraded).toBe(true); // conservative δ, not a calibrated value
  });

  it("calibrated δ ⇒ gate enabled (degraded=false)", () => {
    expect(noiseFloorGate(0.5, true)).toMatchObject({ passed: true, degraded: false });
    expect(noiseFloorGate(-0.5, true)).toMatchObject({ passed: false, degraded: false });
  });

  it("the floor is S★ − δ", () => {
    const floor = SELECTION_S_STAR - NOISE_FLOOR_DELTA;
    expect(noiseFloorGate(floor, true).passed).toBe(true); // ≥ floor passes
    expect(noiseFloorGate(floor - 1e-9, true).passed).toBe(false); // strictly below fails
  });
});
