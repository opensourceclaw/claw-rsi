/**
 * claw-rsi v5.3.0 — SuccessRateStats tests
 */

import { describe, it, expect } from "vitest";
import { SuccessRateStats } from "../src/success-rate-stats.js";

function makeRecord(id: string, overrides: any = {}): any {
  return {
    proposalId: id, title: `P ${id}`, targetModule: "mem", action: "tune", risk: "low",
    finalStatus: "applied", effect: { effect: "improved", delta: { a: 0.1 } }, recordedAt: Date.now(), ...overrides,
  };
}

describe("SuccessRateStats", () => {
  it("groups by target module", () => {
    const records = [
      makeRecord("p1", { targetModule: "mem", effect: { effect: "improved", delta: { a: 0.2 } } }),
      makeRecord("p2", { targetModule: "cog", effect: { effect: "regressed", delta: { a: -0.1 } } }),
    ];
    const stats = new SuccessRateStats(records);
    const report = stats.compute();
    expect(report.byTargetModule.length).toBe(2);
  });

  it("computes overall stats", () => {
    const records = [
      makeRecord("p1", { effect: { effect: "improved", delta: { a: 0.1 } } }),
      makeRecord("p2", { effect: { effect: "improved", delta: { a: 0.2 } } }),
    ];
    const stats = new SuccessRateStats(records);
    expect(stats.compute().overall.total).toBe(2);
    expect(stats.compute().overall.successRate).toBe(1);
  });

  it("ROI ranking is ordered", () => {
    const records = [
      makeRecord("p1", { targetModule: "mem", action: "tune", effect: { effect: "improved", delta: { a: 0.5 } } }),
      makeRecord("p2", { targetModule: "cog", action: "replace", effect: { effect: "regressed", delta: { a: -0.2 } } }),
      makeRecord("p3", { targetModule: "mem", action: "tune", effect: { effect: "improved", delta: { a: 0.4 } } }),
    ];
    const stats = new SuccessRateStats(records);
    const roi = stats.getTopROI();
    expect(roi.length).toBeGreaterThan(0);
    expect(roi[0].roi).toBeGreaterThanOrEqual(roi[roi.length - 1].roi);
  });

  it("getByCategory works", () => {
    const records = [
      makeRecord("p1", { targetModule: "mem", effect: { effect: "improved", delta: {} } }),
      makeRecord("p2", { targetModule: "mem", effect: { effect: "improved", delta: {} } }),
    ];
    const stats = new SuccessRateStats(records);
    expect(stats.getByCategory("targetModule").length).toBe(1);
  });

  it("empty history works", () => {
    const stats = new SuccessRateStats([]);
    expect(stats.compute().overall.total).toBe(0);
  });
});
