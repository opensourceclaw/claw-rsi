import { describe, it, expect } from "vitest";
import { Analyzer } from "../src/analyzer";
import { Observer } from "../src/observer";

describe("Analyzer", () => {
  it("analyze returns report with summary", () => {
    const obs = new Observer();
    const snap = obs.collect();
    const analyzer = new Analyzer();
    const report = analyzer.analyze(snap);
    expect(report.summary).toBeDefined();
    expect(report.findings).toBeDefined();
    expect(Array.isArray(report.findings)).toBe(true);
  });

  it("findings have required fields", () => {
    const obs = new Observer();
    const snap = obs.collect();
    const report = new Analyzer().analyze(snap);
    for (const f of report.findings) {
      expect(f.metric).toBeDefined();
      expect(f.severity).toBeDefined();
      expect(f.message).toBeDefined();
    }
  });
});
