/**
 * claw-rsi v5.1.0 — Dry-run mode tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const mockRunCycle = vi.fn();

const mockLoop = {
  config: { dryRun: false, autoApply: false, maxProposals: 3 },
  runCycle: mockRunCycle,
} as any;

describe("Dry-run mode", () => {
  beforeEach(() => {
    mockRunCycle.mockReset();
    mockRunCycle.mockResolvedValue({
      success: true,
      stageFailed: null,
      snapshot: null,
      analysis: null,
      proposals: [
        { id: "p1", domain: "performance", summary: "test proposal", confidence: 0.8 },
      ],
      applied: [],
      rejected: [],
      evolve: null,
      message: "dry run",
    });
    mockLoop.config = { dryRun: false, autoApply: false, maxProposals: 3 };
  });

  it("dry-run produces proposals without applying", async () => {
    const { RSIScheduler } = await import("../src/scheduler.js");
    const scheduler = new RSIScheduler(mockLoop, { dryRun: true, enabled: true });
    await scheduler.triggerNow();
    expect(mockRunCycle).toHaveBeenCalledTimes(1);
    // dryRun=true was set on the loop config
    expect(mockLoop.config.dryRun).toBe(false); // restored after cycle
  });

  it("non-dry-run allows proposals to be applied", async () => {
    const { RSIScheduler } = await import("../src/scheduler.js");
    const scheduler = new RSIScheduler(mockLoop, { dryRun: false, enabled: true });
    await scheduler.triggerNow();
    expect(mockRunCycle).toHaveBeenCalledTimes(1);
  });

  it("scheduler dryRun flag propagates to loop config during cycle", async () => {
    const { RSIScheduler } = await import("../src/scheduler.js");
    const scheduler = new RSIScheduler(mockLoop, { dryRun: true });

    // Track what dryRun value loop.config has during runCycle call
    const dryRunValues: boolean[] = [];
    mockRunCycle.mockImplementation(() => {
      dryRunValues.push(mockLoop.config.dryRun);
      return {
        success: true, stageFailed: null, snapshot: null, analysis: null,
        proposals: [], applied: [], rejected: [], evolve: null, message: "ok",
      };
    });

    await scheduler.triggerNow();
    expect(dryRunValues[0]).toBe(true);
  });

  it("restores original config after triggerNow even on failure", async () => {
    const { RSIScheduler } = await import("../src/scheduler.js");
    mockRunCycle.mockRejectedValue(new Error("cycle failed"));

    const scheduler = new RSIScheduler(mockLoop, { dryRun: true, maxProposalsPerCycle: 7 });
    try {
      await scheduler.triggerNow();
    } catch {}

    // Config should be restored
    expect(mockLoop.config.dryRun).toBe(false);
    expect(mockLoop.config.maxProposals).toBe(3);
  });
});
