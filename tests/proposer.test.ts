import { describe, it, expect } from "vitest";
import { Proposer } from "../src/proposer";
import { Observer } from "../src/observer";
import { Analyzer } from "../src/analyzer";

describe("Proposer", () => {
  it("generates proposals from analysis", () => {
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposer = new Proposer();
    const proposals = proposer.propose(report);
    expect(Array.isArray(proposals)).toBe(true);
  });

  it("proposals have required structure", () => {
    const snap = new Observer().collect();
    const report = new Analyzer().analyze(snap);
    const proposals = new Proposer().propose(report);
    if (proposals.length > 0) {
      expect(proposals[0].id).toBeDefined();
      expect(proposals[0].title).toBeDefined();
      expect(proposals[0].domain).toBeDefined();
    }
  });
});
