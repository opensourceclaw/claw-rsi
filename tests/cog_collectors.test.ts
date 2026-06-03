import { describe, it, expect } from "vitest";
import { cogConfidenceCollector, cogCalibrationCollector, cogTemporalCollector } from "../src/cog_collectors";

describe("CogCollectors", () => {
  it("confidence collector returns 0-1", () => {
    expect(cogConfidenceCollector()).toBeGreaterThanOrEqual(0);
    expect(cogConfidenceCollector()).toBeLessThanOrEqual(1);
  });

  it("calibration collector returns 0-1", () => {
    expect(cogCalibrationCollector()).toBeGreaterThanOrEqual(0);
    expect(cogCalibrationCollector()).toBeLessThanOrEqual(1);
  });

  it("temporal collector returns 0-1", () => {
    expect(cogTemporalCollector()).toBeGreaterThanOrEqual(0);
    expect(cogTemporalCollector()).toBeLessThanOrEqual(1);
  });
});
