import { describe, it, expect } from "vitest";
import { memHitRateCollector, memCacheSizeCollector, memHealthScoreCollector } from "../src/mem_collectors";

describe("MemCollectors", () => {
  it("hit rate 0-1", () => { const v = memHitRateCollector(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); });
  it("cache size >=0", () => { expect(memCacheSizeCollector()).toBeGreaterThanOrEqual(0); });
  it("health score 0-1", () => { const v = memHealthScoreCollector(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); });
});
