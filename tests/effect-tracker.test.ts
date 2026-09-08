/**
 * claw-rsi v5.2.0 — EffectTracker tests
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { EffectTracker } from "../src/effect-tracker.js";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

describe("EffectTracker", () => {
  let tmpDir: string;
  let tracker: EffectTracker;

  beforeEach(() => {
    tmpDir = path.join(os.tmpdir(), `rsi-effects-${Date.now()}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    tracker = new EffectTracker(path.join(tmpDir, "rsi-effects.json"));
  });

  afterEach(() => {
    try { fs.rmSync(tmpDir, { recursive: true }); } catch {}
  });

  describe("recordBefore/recordAfter", () => {
    it("records effect with delta", () => {
      tracker.storePending("p1", { mem_hit_rate: 0.5, coverage: 0.7 });
      const record = tracker.recordAfter("p1", { mem_hit_rate: 0.6, coverage: 0.75 });
      expect(record.proposalId).toBe("p1");
      expect(record.delta.mem_hit_rate).toBeCloseTo(0.1, 5);
      expect(record.delta.coverage).toBeCloseTo(0.05, 5);
    });
  });

  describe("effect classification", () => {
    it("classifies as improved when >5% gain", () => {
      tracker.storePending("p1", { score: 0.5 });
      const record = tracker.recordAfter("p1", { score: 0.6 });
      expect(record.effect).toBe("improved");
    });

    it("classifies as regressed when >5% drop", () => {
      tracker.storePending("p1", { score: 0.5 });
      const record = tracker.recordAfter("p1", { score: 0.4 });
      expect(record.effect).toBe("regressed");
    });

    it("classifies as neutral when small change", () => {
      tracker.storePending("p1", { score: 0.5 });
      const record = tracker.recordAfter("p1", { score: 0.51 });
      expect(record.effect).toBe("neutral");
    });
  });

  describe("getHistory", () => {
    it("filters by proposalId", () => {
      tracker.storePending("p1", { a: 0.5 });
      tracker.recordAfter("p1", { a: 0.6 });
      tracker.storePending("p2", { a: 0.5 });
      tracker.recordAfter("p2", { a: 0.4 });
      expect(tracker.getHistory("p1").length).toBe(1);
      expect(tracker.getHistory("p2").length).toBe(1);
    });
  });

  describe("getSummary", () => {
    it("counts effects correctly", () => {
      // v5.6.0 起：各记录用独立维度，避免窗口回扫对共享维度的交叉吸收（保守全维度策略）
      tracker.storePending("p1", { health: 0.5 });
      tracker.recordAfter("p1", { health: 0.6 }); // improved
      tracker.storePending("p2", { coverage: 0.5 });
      tracker.recordAfter("p2", { coverage: 0.4 }); // regressed
      tracker.storePending("p3", { performance: 0.5 });
      tracker.recordAfter("p3", { performance: 0.51 }); // neutral
      const summary = tracker.getSummary();
      expect(summary.total).toBe(3);
      expect(summary.improved).toBe(1);
      expect(summary.regressed).toBe(1);
      expect(summary.neutral).toBe(1);
      expect(summary.precisionRegressed).toBe(0);
    });
  });

  describe("persist/load", () => {
    it("survives roundtrip", () => {
      tracker.storePending("p1", { a: 0.5 });
      tracker.recordAfter("p1", { a: 0.6 });
      tracker.persist();

      const tracker2 = new EffectTracker(path.join(tmpDir, "rsi-effects.json"));
      expect(tracker2.getHistory().length).toBe(1);
      expect(tracker2.getSummary().total).toBe(1);
    });
  });

  describe("empty", () => {
    it("returns empty history and summary", () => {
      expect(tracker.getHistory()).toEqual([]);
      expect(tracker.getSummary()).toEqual({
        total: 0, improved: 0, regressed: 0, neutral: 0, precisionRegressed: 0,
      });
    });
  });

  // ------------------------------------------------------------------
  // v5.6.0 — Precision 面二维化（Recall × Precision）
  // ------------------------------------------------------------------

  const FACE_HIGH_TESTED = { touchedBehaviors: ["core-module"], regressionRisk: "high" as const, regressionTested: true };
  const FACE_HIGH_UNTESTED = { touchedBehaviors: ["core-module"], regressionRisk: "high" as const, regressionTested: false };
  const FACE_LOW = { touchedBehaviors: [], regressionRisk: "low" as const, regressionTested: false };

  describe("precisionFace storage (v5.6.0)", () => {
    it("stores third-param precisionFace on record", () => {
      tracker.storePending("p1", { health: 0.5 });
      const record = tracker.recordAfter("p1", { health: 0.6 }, FACE_HIGH_TESTED);
      expect(record.precisionFace).toEqual(FACE_HIGH_TESTED);
    });

    it("omits precisionFace when not provided (single-dim fallback)", () => {
      tracker.storePending("p1", { health: 0.5 });
      const record = tracker.recordAfter("p1", { health: 0.6 });
      expect(record.precisionFace).toBeUndefined();
      expect(record.effect).toBe("improved");
    });
  });

  describe("immediate gate — high-risk without regression tests (v5.6.0)", () => {
    it("downgrades improved to neutral when high-risk and untested", () => {
      tracker.storePending("p1", { health: 0.5 });
      const record = tracker.recordAfter("p1", { health: 0.6 }, FACE_HIGH_UNTESTED);
      expect(record.effect).toBe("neutral");
    });

    it("keeps improved when high-risk but tested", () => {
      tracker.storePending("p1", { health: 0.5 });
      const record = tracker.recordAfter("p1", { health: 0.6 }, FACE_HIGH_TESTED);
      expect(record.effect).toBe("improved");
    });

    it("keeps improved for low-risk untested (gate is high-risk only)", () => {
      tracker.storePending("p1", { health: 0.5 });
      const record = tracker.recordAfter("p1", { health: 0.6 }, FACE_LOW);
      expect(record.effect).toBe("improved");
    });

    it("does not touch regressed classification (regression priority)", () => {
      tracker.storePending("p1", { health: 0.5 });
      const record = tracker.recordAfter("p1", { health: 0.4 }, FACE_HIGH_TESTED);
      expect(record.effect).toBe("regressed");
    });
  });

  describe("window back-scan — lag regression (v5.6.0)", () => {
    it("window regression record: overwrite effect, set flag, write windowScan", () => {
      tracker.storePending("p1", { health: 0.5, mem: 0.8 });
      tracker.recordAfter("p1", { health: 0.6, mem: 0.85 }, FACE_HIGH_TESTED); // improved

      // 下次快照 mem 从 0.8 掉到 0.7（-12.5% < -5%）→ p1 窗口回归
      tracker.storePending("p2", { health: 0.55, mem: 0.7 });
      const p2 = tracker.recordAfter("p2", { health: 0.55, mem: 0.7 }, FACE_LOW);

      const p1 = tracker.getHistory("p1")[0];
      expect(p1.effect).toBe("regressed");
      expect(p1.precisionFace!.regressedWithinWindow).toBe(true);
      expect(p1.windowScan!.dimension).toBe("mem");
      expect(p1.windowScan!.delta).toBeCloseTo(-0.1, 5);
      expect(tracker.getSummary().precisionRegressed).toBe(1);
      expect(tracker.getSummary().regressed).toBe(1);
      expect(tracker.getSummary().improved).toBe(0);
      expect(p2.effect).toBe("neutral"); // p2 自身 delta 全 0 → neutral（p2 before 由 storePending 提供）
    });
  });

  describe("window back-scan — absorption & guards (v5.6.0)", () => {
    it("is idempotent: once flagged, later scans do not re-flag or overwrite windowScan", () => {
      tracker.storePending("p1", { health: 0.5, mem: 0.8 });
      tracker.recordAfter("p1", { health: 0.6, mem: 0.85 }, FACE_HIGH_TESTED);

      tracker.storePending("p2", { health: 0.55, mem: 0.7 });
      tracker.recordAfter("p2", { health: 0.55, mem: 0.7 }, FACE_LOW); // flags p1

      // 再次更坏快照：p1 吸收态不被重写，windowScan 保持首次命中
      // 再次更坏快照（mem 0.5 < 0.7 会命中 p2——neutral 被滞后标回归，矩阵行为；不影响 p1 吸收态）
      tracker.storePending("p3", { health: 0.5, mem: 0.5 });
      tracker.recordAfter("p3", { health: 0.5, mem: 0.5 }, FACE_LOW);

      const p1 = tracker.getHistory("p1")[0];
      expect(p1.precisionFace!.regressedWithinWindow).toBe(true);
      expect(p1.windowScan!.dimension).toBe("mem");
      expect(p1.windowScan!.delta).toBeCloseTo(-0.1, 5);
      expect(tracker.getSummary().precisionRegressed).toBe(2); // p1 + p2（p3 快照恶化 p2 维度）
    });

    it("skips records outside the regression window (old appliedAt)", () => {
      const old = {
        proposalId: "p-old",
        beforeMetrics: { health: 0.5 },
        afterMetrics: { health: 0.6 },
        appliedAt: Date.now() - 8 * 24 * 60 * 60 * 1000, // 8 days ago (> 7d default window)
        measuredAt: Date.now() - 8 * 24 * 60 * 60 * 1000 + 1000,
        effect: "improved" as const,
        delta: { health: 0.1 },
      };
      const file = path.join(tmpDir, "old.json");
      fs.writeFileSync(file, JSON.stringify([old], null, 2), "utf-8");
      const t = new EffectTracker(file); // 默认 7 天窗口

      t.storePending("p-new", { health: 0.9 });
      t.recordAfter("p-new", { health: 0.3 }, FACE_LOW); // 大降，但 p-old 已出窗口

      const kept = t.getHistory("p-old")[0];
      expect(kept.effect).toBe("improved");
      expect(kept.precisionFace?.regressedWithinWindow).toBeUndefined();
    });

    it("skips legacy records without beforeMetrics (guard)", () => {
      const legacy = {
        proposalId: "p-legacy",
        beforeMetrics: {} as Record<string, number>, // 无快照（旧数据）
        afterMetrics: { health: 0.6 },
        appliedAt: Date.now(),
        measuredAt: Date.now(),
        effect: "improved" as const,
        delta: {},
      };
      const file = path.join(tmpDir, "legacy.json");
      fs.writeFileSync(file, JSON.stringify([legacy], null, 2), "utf-8");
      const t = new EffectTracker(file);

      t.storePending("p-new", { health: 0.9 });
      t.recordAfter("p-new", { health: 0.3 }, FACE_LOW);

      expect(t.getHistory("p-legacy")[0].effect).toBe("improved");
      expect(t.getSummary().precisionRegressed).toBe(0);
    });

    it("legacy record without precisionFace is still scanned (conservative full-dim)", () => {
      const legacy = {
        proposalId: "p-legacy",
        beforeMetrics: { health: 0.5 },
        afterMetrics: { health: 0.6 },
        appliedAt: Date.now(),
        measuredAt: Date.now(),
        effect: "improved" as const,
        delta: { health: 0.1 },
      };
      const file = path.join(tmpDir, "legacy2.json");
      fs.writeFileSync(file, JSON.stringify([legacy], null, 2), "utf-8");
      const t = new EffectTracker(file);

      t.storePending("p-new", { health: 0.4 });
      t.recordAfter("p-new", { health: 0.4 }, FACE_LOW);

      const rec = t.getHistory("p-legacy")[0];
      expect(rec.effect).toBe("regressed");
      expect(rec.precisionFace?.regressedWithinWindow).toBe(true);
    });

    it("respected the regressionWindowDays constructor param", () => {
      // 窗口 1 天：2 天前的记录不出现在新 tracker 的回扫范围
      const old = {
        proposalId: "p-old",
        beforeMetrics: { health: 0.5 },
        afterMetrics: { health: 0.6 },
        appliedAt: Date.now() - 2 * 24 * 60 * 60 * 1000,
        measuredAt: Date.now() - 2 * 24 * 60 * 60 * 1000 + 1000,
        effect: "improved" as const,
        delta: { health: 0.1 },
      };
      const file = path.join(tmpDir, "window1.json");
      fs.writeFileSync(file, JSON.stringify([old], null, 2), "utf-8");
      const t1 = new EffectTracker(file, 1); // 1-day window → 2-day-old record out of window
      t1.storePending("p-new", { health: 0.9 });
      t1.recordAfter("p-new", { health: 0.2 }, FACE_LOW);
      expect(t1.getHistory("p-old")[0].precisionFace?.regressedWithinWindow).toBeUndefined();

      // 同数据 + 7 天窗口 → 记录在窗口内被回扫
      const t2 = new EffectTracker(file, 7);
      t2.storePending("p-new", { health: 0.9 });
      t2.recordAfter("p-new", { health: 0.2 }, FACE_LOW);
      expect(t2.getHistory("p-old")[0].precisionFace?.regressedWithinWindow).toBe(true);
    });
  });

  describe("window back-scan — known-limitation false positive (v5.6.0, Friday ruling #3)", () => {
    it("improvement dimension hit by unrelated fluctuation is flagged — documented limitation", () => {
      // 误报场景：p1 改进 health，后续无关维度 coverage 波动（相对 p1.before 下降）
      // 保守全维度策略无行为级映射 → 标记窗口回归。此为已知限制（裁决 #3 附条件 b）。
      tracker.storePending("p1", { health: 0.5, coverage: 0.9 });
      tracker.recordAfter("p1", { health: 0.6, coverage: 0.9 }, FACE_HIGH_TESTED); // improved on health

      tracker.storePending("p2", { health: 0.62, coverage: 0.7 }); // coverage 无关波动 -22%
      tracker.recordAfter("p2", { health: 0.62, coverage: 0.7 }, FACE_LOW);

      const p1 = tracker.getHistory("p1")[0];
      expect(p1.effect).toBe("regressed"); // 已知限制：误报
      expect(p1.windowScan!.dimension).toBe("coverage");
      expect(p1.windowScan!.delta).toBeCloseTo(-0.2, 5);
      // 记录在案：windowScan 审计字段使误报可追溯
    });
  });

  describe("persist/load with precisionFace (v5.6.0)", () => {
    it("roundtrips precisionFace and regressedWithinWindow", () => {
      const file = path.join(tmpDir, "face.json");
      const t1 = new EffectTracker(file);
      t1.storePending("p1", { health: 0.5, mem: 0.8 });
      t1.recordAfter("p1", { health: 0.6, mem: 0.85 }, FACE_HIGH_TESTED);

      t1.storePending("p2", { health: 0.55, mem: 0.7 });
      t1.recordAfter("p2", { health: 0.55, mem: 0.7 }, FACE_LOW);

      const t2 = new EffectTracker(file);
      const p1 = t2.getHistory("p1")[0];
      expect(p1.precisionFace).toEqual({ ...FACE_HIGH_TESTED, regressedWithinWindow: true });
      expect(p1.windowScan!.dimension).toBe("mem");
      expect(p1.windowScan!.delta).toBeCloseTo(-0.1, 5);
      expect(t2.getSummary().precisionRegressed).toBe(1);
    });
  });
});
