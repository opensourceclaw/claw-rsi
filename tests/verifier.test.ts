import { describe, it, expect } from "vitest";
import { Verifier } from "../src/verifier";
import { Observer } from "../src/observer";
import { Analyzer } from "../src/analyzer";
import { Proposer } from "../src/proposer";

describe("Verifier", () => {
  it("verifies proposals", () => {
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposals = new Proposer().propose(report);
    const verifier = new Verifier();
    for (const p of proposals) {
      const v = verifier.verify(p, snap);
      expect(v.passed !== undefined).toBe(true);
      expect(v.reason).toBeDefined();
    }
  });

  it("verdicts have consistent structure", () => {
    const verifier = new Verifier();
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposals = new Proposer().propose(report);
    if (proposals.length > 0) {
      const v = verifier.verify(proposals[0]);
      expect(typeof v.passed).toBe("boolean");
      expect(typeof v.reason).toBe("string");
    }
  });
});
