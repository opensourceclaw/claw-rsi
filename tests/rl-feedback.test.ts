/**
 * claw-rsi v5.3.0 — RLFeedback tests
 */

import { describe, it, expect } from "vitest";
import { RLFeedback } from "../src/rl-feedback.js";

function makeRecord(id: string, overrides: any = {}): any {
  return {
    proposalId: id, title: `P ${id}`, targetModule: "mem", action: "tune", risk: "low",
    finalStatus: "applied", effect: { effect: "improved", delta: { a: 0.1 } }, recordedAt: Date.now(), ...overrides,
  };
}

describe("RLFeedback", () => {
  it("generates signals from mixed history", () => {
    const records = [
      makeRecord("p1", { targetModule: "mem", action: "tune", effect: { effect: "improved" } }),
      makeRecord("p2", { targetModule: "mem", action: "tune", effect: { effect: "improved" } }),
      makeRecord("p3", { targetModule: "cog", action: "replace", effect: { effect: "regressed" } }),
    ];
    const feedback = new RLFeedback(records).generate();
    expect(feedback.signals.length).toBeGreaterThan(0);
    expect(feedback.summary.total).toBeGreaterThan(0);
  });

  it("positive signal for high success rate", () => {
    const records = Array(5).fill(null).map((_, i) =>
      makeRecord(`p${i}`, { targetModule: "mem", action: "tune", effect: { effect: "improved" } })
    );
    const feedback = new RLFeedback(records).generate();
    const sig = feedback.signals.find(s => s.targetModule === "mem");
    expect(sig!.signalType).toBe("positive");
    expect(sig!.magnitude).toBeGreaterThan(0.6);
  });

  it("negative signal for low success rate", () => {
    const records = [
      makeRecord("p1", { targetModule: "cog", action: "replace", effect: { effect: "regressed" } }),
      makeRecord("p2", { targetModule: "cog", action: "replace", effect: { effect: "regressed" } }),
      makeRecord("p3", { targetModule: "cog", action: "replace", effect: { effect: "regressed" } }),
    ];
    const feedback = new RLFeedback(records).generate();
    const sig = feedback.signals.find(s => s.targetModule === "cog");
    expect(sig!.signalType).toBe("negative");
  });

  it("getSignalsForModule filters", () => {
    const records = [
      makeRecord("p1", { targetModule: "mem", action: "tune", effect: { effect: "improved" } }),
      makeRecord("p2", { targetModule: "cog", action: "add", effect: { effect: "improved" } }),
    ];
    const rl = new RLFeedback(records);
    expect(rl.getSignalsForModule("mem").length).toBe(1);
  });

  it("toRLFormat produces valid JSON", () => {
    const records = [makeRecord("p1")];
    const json = new RLFeedback(records).toRLFormat();
    const parsed = JSON.parse(json);
    expect(parsed.signals).toBeDefined();
    expect(parsed.summary).toBeDefined();
  });

  it("empty history produces empty signals", () => {
    const feedback = new RLFeedback([]).generate();
    expect(feedback.signals).toEqual([]);
    expect(feedback.summary.total).toBe(0);
  });
});
