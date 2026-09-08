/**
 * claw-rsi v5.1.0 — RSIScheduler tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

// Mock RSILoop.runCycle to avoid side effects
const mockRunCycle = vi.fn();

const mockLoop = {
  config: { dryRun: false, autoApply: false, maxProposals: 3 },
  runCycle: mockRunCycle,
} as any;

// Dynamic import to avoid module-level side effects
async function createScheduler(config?: any) {
  const { RSIScheduler } = await import("../src/scheduler.js");
  return new RSIScheduler(mockLoop, config);
}

describe("RSIScheduler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockRunCycle.mockReset();
    mockRunCycle.mockResolvedValue({
      success: true,
      stageFailed: null,
      snapshot: null,
      analysis: null,
      proposals: [],
      applied: [],
      rejected: [],
      evolve: null,
      message: "test cycle",
    });
    mockLoop.config = { dryRun: false, autoApply: false, maxProposals: 3 };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("constructor", () => {
    it("uses defaults when no config", async () => {
      const scheduler = await createScheduler();
      const state = scheduler.getStatus();
      expect(state.status).toBe("idle");
      expect(state.config.intervalMs).toBe(6 * 60 * 60 * 1000);
      expect(state.config.dryRun).toBe(true);
      expect(state.config.enabled).toBe(false);
    });

    it("merges partial config", async () => {
      const scheduler = await createScheduler({ dryRun: false, enabled: true });
      const state = scheduler.getStatus();
      expect(state.config.dryRun).toBe(false);
      expect(state.config.enabled).toBe(true);
    });
  });

  describe("start/stop", () => {
    it("throws when started without enabled", async () => {
      const scheduler = await createScheduler();
      expect(() => scheduler.start()).toThrow("not enabled");
    });

    it("starts successfully when enabled", async () => {
      const scheduler = await createScheduler({ enabled: true });
      scheduler.start();
      const state = scheduler.getStatus();
      expect(state.status).toBe("scheduled");
      expect(state.nextRunAt).not.toBeNull();
    });

    it("stop clears timer", async () => {
      const scheduler = await createScheduler({ enabled: true });
      scheduler.start();
      scheduler.stop();
      const state = scheduler.getStatus();
      expect(state.status).toBe("idle");
      expect(state.nextRunAt).toBeNull();
    });

    it("double start is idempotent", async () => {
      const scheduler = await createScheduler({ enabled: true });
      scheduler.start();
      scheduler.start(); // should not create second timer
      const state = scheduler.getStatus();
      expect(state.status).toBe("scheduled");
    });
  });

  describe("triggerNow", () => {
    it("executes cycle and returns result", async () => {
      const scheduler = await createScheduler({ enabled: true });
      const result = await scheduler.triggerNow();
      expect(mockRunCycle).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(true);
    });

    it("applies dryRun config during cycle and restores after", async () => {
      const scheduler = await createScheduler({ dryRun: true });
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
      // config restored to original after cycle
      expect(mockLoop.config.dryRun).toBe(false);
    });

    it("overrides dryRun with parameter", async () => {
      const scheduler = await createScheduler({ dryRun: true });
      await scheduler.triggerNow(false);
      expect(mockLoop.config.dryRun).toBe(false); // was set to false during cycle
    });

    it("updates lastRun/lastRunAt", async () => {
      const scheduler = await createScheduler();
      await scheduler.triggerNow();
      const state = scheduler.getStatus();
      expect(state.lastRun).not.toBeNull();
      expect(state.lastRunAt).not.toBeNull();
    });

    it("returns to scheduled after scheduled run", async () => {
      const scheduler = await createScheduler({ enabled: true });
      scheduler.start();
      await scheduler.triggerNow();
      const state = scheduler.getStatus();
      expect(state.status).toBe("scheduled");
    });
  });

  describe("config update", () => {
    it("updates config partially", async () => {
      const scheduler = await createScheduler();
      scheduler.updateConfig({ enabled: true, intervalMs: 3600000 });
      const state = scheduler.getStatus();
      expect(state.config.enabled).toBe(true);
      expect(state.config.intervalMs).toBe(3600000);
    });

    it("carries regressionWindowDays through config (v5.6.0)", async () => {
      const scheduler = await createScheduler({ regressionWindowDays: 3 });
      expect(scheduler.getStatus().config.regressionWindowDays).toBe(3);
      scheduler.updateConfig({ regressionWindowDays: 14 });
      expect(scheduler.getStatus().config.regressionWindowDays).toBe(14);
    });

    it("omits regressionWindowDays by default (tracker defaults to 7)", async () => {
      const scheduler = await createScheduler();
      expect(scheduler.getStatus().config.regressionWindowDays).toBeUndefined();
    });
  });

  // v5.6.0 — precisionFace 适配层：proposal → PrecisionFace（提取函数单测；
  // triggerNow→recordAfter 全链集成在 T4 共享实例注入后补，防污染 .devclaw 真实数据）
  describe("proposalPrecisionFace (v5.6.0)", () => {
    const base = {
      id: "p1", title: "t", domain: "test", description: "d",
      expectedImpact: "e", sourceFinding: "coverageScore",
    };

    it("extracts face from regressionDeclaration with tested flag", async () => {
      const { proposalPrecisionFace } = await import("../src/scheduler.js");
      const face = proposalPrecisionFace({
        ...base,
        riskLevel: "high",
        regressionDeclaration: {
          touchedBehaviors: ["coverage-rules"],
          potentialRegressions: [],
          accompaniedTests: ["cov-edge.test"],
        },
      });
      expect(face).toEqual({
        touchedBehaviors: ["coverage-rules"],
        regressionRisk: "high",
        regressionTested: true,
      });
    });

    it("marks regressionTested=false when accompaniedTests empty", async () => {
      const { proposalPrecisionFace } = await import("../src/scheduler.js");
      const face = proposalPrecisionFace({
        ...base,
        riskLevel: "medium",
        regressionDeclaration: {
          touchedBehaviors: ["x"],
          potentialRegressions: [],
          accompaniedTests: [],
        },
      });
      expect(face).toEqual({ touchedBehaviors: ["x"], regressionRisk: "medium", regressionTested: false });
    });

    it("returns undefined without declaration (single-dim fallback)", async () => {
      const { proposalPrecisionFace } = await import("../src/scheduler.js");
      expect(proposalPrecisionFace({ ...base, riskLevel: "low" })).toBeUndefined();
    });
  });

  describe("status reporting", () => {
    it("returns idle when never started", async () => {
      const scheduler = await createScheduler();
      expect(scheduler.getStatus().status).toBe("idle");
    });

    it("returns config copy not reference", async () => {
      const scheduler = await createScheduler();
      const state1 = scheduler.getStatus();
      state1.config.enabled = true;
      const state2 = scheduler.getStatus();
      expect(state2.config.enabled).toBe(false);
    });
  });
});
