// claw-rsi v1.0 — Collectors test suite (cog + rl)
import { describe, it, expect } from "vitest";
import {
  createCogCollectors,
  cogConfidenceCollector,
  cogCalibrationCollector,
  cogTemporalCollector,
} from "../src/cog_collectors";
import {
  createRlCollectors,
  rlTrainingProgressCollector,
  rlRewardWeightCollector,
} from "../src/rl_collectors";

// ===========================================================================
// Cog collectors
// ===========================================================================

describe("Cog collectors", () => {
  it("createCogCollectors returns 3 collectors", () => {
    const collectors = createCogCollectors();
    expect(collectors.length).toBe(3);
    expect(collectors.map((c) => c.metricName)).toEqual([
      "cogConfidence",
      "cogCalibration",
      "cogTemporal",
    ]);
    expect(collectors.every((c) => c.label === "claw-cog")).toBe(true);
  });

  it("createCogCollectors returns empty when disabled", () => {
    expect(createCogCollectors({ enabled: false })).toHaveLength(0);
  });

  it("cogConfidenceCollector returns a number in [0, 1]", () => {
    const score = cogConfidenceCollector();
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it("cogCalibrationCollector returns a number in [0, 1]", () => {
    const score = cogCalibrationCollector();
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it("cogTemporalCollector returns a number in [0, 1]", () => {
    const score = cogTemporalCollector();
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it("all cog collectors are callable functions", () => {
    expect(typeof cogConfidenceCollector).toBe("function");
    expect(typeof cogCalibrationCollector).toBe("function");
    expect(typeof cogTemporalCollector).toBe("function");
  });
});

// ===========================================================================
// RL collectors
// ===========================================================================

describe("RL collectors", () => {
  it("createRlCollectors returns 2 collectors", () => {
    const collectors = createRlCollectors();
    expect(collectors.length).toBe(2);
    expect(collectors.map((c) => c.metricName)).toEqual([
      "rlTrainingProgress",
      "rlRewardWeight",
    ]);
    expect(collectors.every((c) => c.label === "claw-rl")).toBe(true);
  });

  it("createRlCollectors returns empty when disabled", () => {
    expect(createRlCollectors({ enabled: false })).toHaveLength(0);
  });

  it("rlTrainingProgressCollector returns a number in [0, 1]", () => {
    const score = rlTrainingProgressCollector();
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it("rlRewardWeightCollector returns a number in [0, 1]", () => {
    const score = rlRewardWeightCollector();
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it("all rl collectors are callable functions", () => {
    expect(typeof rlTrainingProgressCollector).toBe("function");
    expect(typeof rlRewardWeightCollector).toBe("function");
  });
});
