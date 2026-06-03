import { describe, it, expect } from "vitest";
import { AutoRollback } from "../src/evolution/auto_rollback";

describe("AutoRollback", () => {
  it("creates with default config", () => {
    const rb = new AutoRollback();
    expect(rb).toBeDefined();
  });

  it("checkRegression returns action", () => {
    const rb = new AutoRollback({ healthThreshold: 0.5 });
    const action = rb.checkRegression(
      { healthScore: 0.9, coverageScore: 0.8, performanceScore: 0.85, sourceLabels: {} },
      { healthScore: 0.3, coverageScore: 0.7, performanceScore: 0.6, sourceLabels: {} }
    );
    expect(action).toBeDefined();
  });
});
