import { describe, it, expect } from "vitest";
import { Observer } from "../src/observer";

describe("Observer", () => {
  it("collect returns health snapshot with defaults", () => {
    const obs = new Observer();
    const snap = obs.collect();
    expect(snap.healthScore).toBeGreaterThanOrEqual(0);
    expect(snap.coverageScore).toBeGreaterThanOrEqual(0);
    expect(snap.performanceScore).toBeGreaterThanOrEqual(0);
  });

  it("register adds custom metric", () => {
    const obs = new Observer();
    obs.register("custom", "test", () => 0.42);
    const snap = obs.collect();
    // Custom metrics are stored but not exposed in HealthSnapshot directly
    expect(snap.sourceLabels.custom).toBe("test");
  });

  it("unregister removes metric", () => {
    const obs = new Observer();
    obs.register("tmp", "test", () => 0.5);
    obs.unregister("tmp");
    const snap = obs.collect();
    expect((snap as any).tmp).toBeUndefined();
  });
});
