import { describe, it, expect } from "vitest";
import { ProposalGenerator } from "../src/evolution/proposal_generator";

describe("ProposalGenerator", () => {
  it("creates instance", () => {
    const gen = new ProposalGenerator();
    expect(gen).toBeDefined();
  });
});
