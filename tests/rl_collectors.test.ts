import { describe, it, expect } from "vitest";
import { rlTrainingProgressCollector, rlRewardWeightCollector } from "../src/rl_collectors";

describe("RlCollectors", () => {
  it("training progress 0-1", () => { const v = rlTrainingProgressCollector(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); });
  it("reward weight 0-1", () => { const v = rlRewardWeightCollector(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); });
});
