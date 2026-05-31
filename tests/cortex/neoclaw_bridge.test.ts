// claw-rsi v1.1 — NeoclawBridge tests
import { describe, it, expect } from "vitest";
import { NeoclawBridge } from "../../src/cortex/neoclaw_bridge";

describe("NeoclawBridge", () => {
  it("can be instantiated without throwing", () => {
    expect(() => new NeoclawBridge()).not.toThrow();
  });

  it("pullFailureSignals always returns an array (graceful degradation)", () => {
    const bridge = new NeoclawBridge();
    const signals = bridge.pullFailureSignals();
    expect(Array.isArray(signals)).toBe(true);
    // Each signal (if any) has expected shape
    for (const s of signals) {
      expect(s).toHaveProperty("type");
      expect(s).toHaveProperty("severity");
      expect(s).toHaveProperty("source", "neoclaw");
      expect(s).toHaveProperty("timestamp");
    }
  });

  it("getStatistics returns non-null data or null based on availability", () => {
    const bridge = new NeoclawBridge();
    const stats = bridge.getStatistics();
    if (bridge.isAvailable) {
      expect(stats).not.toBeNull();
      expect(stats).toHaveProperty("total");
      expect(stats).toHaveProperty("byCategory");
      expect(stats).toHaveProperty("bySeverity");
    } else {
      expect(stats).toBeNull();
    }
  });
});
