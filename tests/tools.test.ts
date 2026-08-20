/**
 * claw-rsi — plugin tool functions (v2-COVERAGE)
 */
import { describe, it, expect, vi } from "vitest";
import { RSIScheduler } from "../src/scheduler.js";
import { Observer } from "../src/observer.js";
import { Analyzer } from "../src/analyzer.js";
import { rsiRunCycle } from "../src/tools/rsi_run_cycle.js";
import { rsiStatus } from "../src/tools/rsi_status.js";
import { rsiPullSignals } from "../src/tools/rsi_pull_signals.js";

const cycleResult = {
  success: true,
  stageFailed: null,
  snapshot: null,
  analysis: null,
  proposals: [],
  applied: [],
  rejected: [],
  evolve: null,
  message: "test cycle",
};

function createScheduler() {
  const loop = {
    config: { dryRun: false, autoApply: false, maxProposals: 3 },
    runCycle: vi.fn().mockResolvedValue(cycleResult),
  } as any;
  return new RSIScheduler(loop, { enabled: false });
}

describe("rsiRunCycle", () => {
  it("triggers a cycle and returns result + scheduler state", async () => {
    const scheduler = createScheduler();
    const out = await rsiRunCycle(scheduler, { dryRun: true });
    expect(out.success).toBe(true);
    expect(out.result.success).toBe(true);
    expect(out.schedulerState).toHaveProperty("status");
  });

  it("works with default input", async () => {
    const scheduler = createScheduler();
    const out = await rsiRunCycle(scheduler);
    expect(out.success).toBe(true);
  });
});

describe("rsiStatus", () => {
  it("reports scheduler state, last cycle and effects", async () => {
    const scheduler = createScheduler();
    const observer = new Observer();
    const out = await rsiStatus(scheduler, observer);
    expect(out.scheduler).toHaveProperty("status");
    expect(out.health).toHaveProperty("healthScore");
    expect(out.effects).toBeDefined();
    expect(out.lastCycle).toBeNull();
  });

  it("reports lastRun after a cycle", async () => {
    const scheduler = createScheduler();
    await scheduler.triggerNow();
    const out = await rsiStatus(scheduler, new Observer());
    expect(out.lastCycle).toBeDefined();
  });
});

describe("rsiPullSignals", () => {
  it("pulls health and analysis", async () => {
    const observer = new Observer();
    const analyzer = new Analyzer();
    const out = await rsiPullSignals(observer, analyzer);
    expect(out.health).toHaveProperty("healthScore");
    expect(out.analysis).toHaveProperty("findings");
  });
});
