/**
 * claw-rsi — RSICapability adapter tests (v2-COVERAGE)
 */
import { describe, it, expect } from "vitest";
import { RSICapability } from "../src/capability/index.js";

describe("RSICapability", () => {
  it("runCycle returns a cycle result", async () => {
    const cap = new RSICapability();
    try {
      const result = await cap.runCycle();
      expect(result).toHaveProperty("success");
      expect(result).toHaveProperty("message");
    } finally {
      await cap.dispose();
    }
  });

  it("getHealth collects a health snapshot", async () => {
    const cap = new RSICapability();
    try {
      const health = await cap.getHealth();
      expect(health).toHaveProperty("healthScore");
      expect(health).toHaveProperty("coverageScore");
      expect(health).toHaveProperty("performanceScore");
    } finally {
      await cap.dispose();
    }
  });

  it("analyze works with and without a snapshot", async () => {
    const cap = new RSICapability();
    try {
      const report = await cap.analyze();
      expect(report).toHaveProperty("findings");
      const health = await cap.getHealth();
      const report2 = await cap.analyze(health);
      expect(report2).toHaveProperty("findings");
    } finally {
      await cap.dispose();
    }
  });

  it("getPatterns returns an array", async () => {
    const cap = new RSICapability();
    try {
      const patterns = await cap.getPatterns();
      expect(Array.isArray(patterns)).toBe(true);
    } finally {
      await cap.dispose();
    }
  });

  it("scheduler can be started and stopped", async () => {
    const cap = new RSICapability();
    try {
      expect(cap.getSchedulerStatus().status).toBe("idle");
      cap.startScheduler();
      const running = cap.getSchedulerStatus();
      expect(running.status).toBe("scheduled");
      cap.stopScheduler();
      expect(cap.getSchedulerStatus().status).toBe("idle");
    } finally {
      await cap.dispose();
    }
  });

  it("startScheduler applies partial config", async () => {
    const cap = new RSICapability();
    try {
      cap.startScheduler({ intervalMs: 30000, enabled: true });
      expect(cap.getSchedulerStatus().config.intervalMs).toBe(30000);
      cap.stopScheduler();
    } finally {
      await cap.dispose();
    }
  });

  it("dispose stops the scheduler and locks the capability", async () => {
    const cap = new RSICapability();
    cap.startScheduler();
    await cap.dispose();
    expect(() => cap.getSchedulerStatus()).toThrow("disposed");
    await expect(cap.runCycle()).rejects.toThrow("disposed");
    await expect(cap.getHealth()).rejects.toThrow("disposed");
    await expect(cap.analyze()).rejects.toThrow("disposed");
    await expect(cap.getPatterns()).rejects.toThrow("disposed");
    expect(() => cap.startScheduler()).toThrow("disposed");
    expect(() => cap.stopScheduler()).toThrow("disposed");
  });

  it("metadata matches rsi capability contract", () => {
    const cap = new RSICapability();
    expect(cap.name).toBe("rsi");
    expect(cap.version).toBe("5.1.0");
  });

  // v5.6.0 T4 — substage reflect 唯一组装点：共享 HistoryStore/EffectTracker 注入两侧
  it("assembles shared history/effects with loop reflect stage (v5.6.0 T4)", async () => {
    const cap = new RSICapability();
    try {
      const anyCap = cap as unknown as {
        scheduler: { getHistory(): unknown; getEffectTracker(): unknown };
        loop: { _reflectStage: unknown };
      };
      // scheduler 侧 store/effect 共享实例可观测；loop 侧 ReflectStage 已装配（同源消费）
      expect(anyCap.scheduler.getHistory()).toBeDefined();
      expect(anyCap.scheduler.getEffectTracker()).toBeDefined();
      expect(anyCap.loop._reflectStage).toBeDefined();
      // reflect 蒸馏连续周期稳定：不崩、不阻断主环
      const r1 = await cap.runCycle();
      const r2 = await cap.runCycle();
      expect(r1.success).toBe(true);
      expect(r2.success).toBe(true);
    } finally {
      await cap.dispose();
    }
  });
});
