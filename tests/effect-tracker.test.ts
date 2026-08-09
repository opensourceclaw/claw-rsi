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
      tracker.storePending("p1", { a: 0.5 });
      tracker.recordAfter("p1", { a: 0.6 }); // improved
      tracker.storePending("p2", { a: 0.5 });
      tracker.recordAfter("p2", { a: 0.4 }); // regressed
      tracker.storePending("p3", { a: 0.5 });
      tracker.recordAfter("p3", { a: 0.51 }); // neutral
      const summary = tracker.getSummary();
      expect(summary.total).toBe(3);
      expect(summary.improved).toBe(1);
      expect(summary.regressed).toBe(1);
      expect(summary.neutral).toBe(1);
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
      expect(tracker.getSummary()).toEqual({ total: 0, improved: 0, regressed: 0, neutral: 0 });
    });
  });
});
