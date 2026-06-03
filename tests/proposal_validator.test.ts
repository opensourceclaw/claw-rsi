import { describe, it, expect } from "vitest";
import { ProposalValidator } from "../src/evolution/proposal_validator";

describe("ProposalValidator", () => {
  it("creates instance", () => {
    const v = new ProposalValidator();
    expect(v).toBeDefined();
  });
});
