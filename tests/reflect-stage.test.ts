/**
 * claw-rsi v5.6.0 — ReflectStage 单元测试（T4 substage reflect）
 * 策略：注入 tmpdir 存储的真实 HistoryStore/EffectTracker（防污染仓库 .devclaw/ 与真实 workspace）；
 * distill 只读性由记录数不变断言锁定。
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { ReflectStage } from "../src/reflect-stage.js";
import type { ReflectDraft } from "../src/reflect-stage.js";
import { HistoryStore } from "../src/history-store.js";
import type { HistoryRecord } from "../src/history-store.js";
import { EffectTracker } from "../src/effect-tracker.js";
import type { EffectRecord } from "../src/effect-tracker.js";

type Status = HistoryRecord["finalStatus"];

interface Seed {
  proposalId: string;
  title: string;
  finalStatus: Status;
  effect?: EffectRecord | null;
  recordedAt?: number;
}

function makeContext(maxDrafts?: number) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-reflect-"));
  const history = new HistoryStore(path.join(dir, "history.json"));
  const effects = new EffectTracker(path.join(dir, "effects.json"), 7);
  const stage = new ReflectStage({ history, effects, ...(maxDrafts !== undefined ? { maxDrafts } : {}) });
  return { history, effects, stage, dir };
}

function seedRecord(s: Seed): HistoryRecord {
  return {
    proposalId: s.proposalId,
    title: s.title,
    targetModule: "harness",
    action: "tune",
    risk: "medium",
    finalStatus: s.finalStatus,
    effect: s.effect ?? null,
    addedToQueueAt: s.recordedAt ?? 1000,
    appliedAt: s.finalStatus === "applied" ? (s.recordedAt ?? 1000) : null,
    verifiedAt: null,
    recordedAt: s.recordedAt ?? Date.now(),
  };
}

/** applied + 改进（delta >0 维度 + precisionFace 触碰面） */
function improvedEffect(proposalId: string): EffectRecord {
  return {
    proposalId,
    beforeMetrics: { healthScore: 0.5 },
    afterMetrics: { healthScore: 0.7 },
    appliedAt: Date.now(),
    measuredAt: Date.now(),
    effect: "improved",
    delta: { healthScore: 0.2 },
    precisionFace: { touchedBehaviors: ["healthScore"], regressionRisk: "low", regressionTested: true },
  };
}

/** 窗口回归吸收态：regressedWithinWindow + windowScan 审计字段 */
function regressedEffect(proposalId: string): EffectRecord {
  return {
    proposalId,
    beforeMetrics: { performanceScore: 0.9 },
    afterMetrics: { performanceScore: 0.8 },
    appliedAt: Date.now(),
    measuredAt: Date.now(),
    effect: "regressed",
    delta: { performanceScore: -0.1 },
    precisionFace: {
      touchedBehaviors: ["performanceScore"],
      regressionRisk: "high",
      regressionTested: true,
      regressedWithinWindow: true,
    },
    windowScan: { dimension: "performanceScore", delta: -0.1 },
  };
}

describe("ReflectStage (v5.6.0 T4)", () => {
  it("distills nothing from an empty history", () => {
    const { stage } = makeContext();
    expect(stage.distill()).toEqual([]);
  });

  it("applied+improved → success-distill with title, touched behaviors and improved dim", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p1", title: "raise memory hit rate", finalStatus: "applied", effect: improvedEffect("p1") }));
    const drafts = stage.distill();
    expect(drafts).toHaveLength(1);
    expect(drafts[0].kind).toBe("success-distill");
    expect(drafts[0].relatedProposalIds).toEqual(["p1"]);
    const c = drafts[0].content;
    expect(c).toContain("raise memory hit rate");
    expect(c).toContain("healthScore");
  });

  it("window-regressed applied → failure-diagnosis carrying scan dim/delta", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p9", title: "retune perf path", finalStatus: "applied", effect: regressedEffect("p9") }));
    const drafts = stage.distill();
    expect(drafts[0].kind).toBe("failure-diagnosis");
    expect(drafts[0].content).toContain("窗口回归");
    expect(drafts[0].content).toContain("performanceScore");
  });

  it("rejected (no effect snapshot) → failure-diagnosis", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p3", title: "aggressive rewrite", finalStatus: "rejected" }));
    const drafts = stage.distill();
    expect(drafts[0].kind).toBe("failure-diagnosis");
    expect(drafts[0].content).toContain("rejected");
    expect(drafts[0].content).toContain("aggressive rewrite");
  });

  it("applied with neutral effect → success-distill (no regression counts as success)", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({
      proposalId: "p4", title: "safe tune", finalStatus: "applied",
      effect: { ...improvedEffect("p4"), effect: "neutral", delta: {}, afterMetrics: { healthScore: 0.5 } },
    }));
    const drafts = stage.distill();
    expect(drafts[0].kind).toBe("success-distill");
  });

  it("non-terminal records are never distilled", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p5", title: "queued item", finalStatus: "approved" }));
    history.record(seedRecord({ proposalId: "p6", title: "still pending", finalStatus: "pending" }));
    expect(stage.distill()).toEqual([]);
  });

  it("caps at maxDrafts, most recent first", () => {
    const { history, stage } = makeContext(2);
    history.record(seedRecord({ proposalId: "p1", title: "oldest", finalStatus: "applied", effect: improvedEffect("p1"), recordedAt: 100 }));
    history.record(seedRecord({ proposalId: "p2", title: "middle", finalStatus: "applied", effect: improvedEffect("p2"), recordedAt: 200 }));
    history.record(seedRecord({ proposalId: "p3", title: "newest", finalStatus: "rejected", recordedAt: 300 }));
    const drafts = stage.distill();
    expect(drafts).toHaveLength(2);
    expect(drafts[0].content).toContain("newest");
    expect(drafts[1].content).toContain("middle");
  });

  it("defaults maxDrafts to 3", () => {
    const { history, stage } = makeContext();
    for (let i = 0; i < 5; i++) {
      history.record(seedRecord({ proposalId: `p${i}`, title: `t${i}`, finalStatus: "applied", effect: improvedEffect(`p${i}`) }));
    }
    expect(stage.distill()).toHaveLength(3);
  });

  it("backs record missing effect from effects store (stale history)", () => {
    const { history, effects, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p7", title: "old applied", finalStatus: "applied" })); // effect null
    effects.storePending("p7", { performanceScore: 0.9 });
    effects.recordAfter("p7", { performanceScore: 0.75 }, {
      touchedBehaviors: ["performanceScore"], regressionRisk: "high", regressionTested: false,
    });
    const drafts = stage.distill();
    expect(drafts[0].kind).toBe("failure-diagnosis");
    expect(drafts[0].content).toContain("regressed");
  });

  it("is idempotent — repeated distill returns the same set", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p1", title: "x", finalStatus: "applied", effect: improvedEffect("p1") }));
    expect(stage.distill()).toEqual(stage.distill());
  });

  it("distill is read-only — history and effects record counts unchanged", () => {
    const { history, effects, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p1", title: "x", finalStatus: "applied", effect: improvedEffect("p1") }));
    history.record(seedRecord({ proposalId: "p2", title: "y", finalStatus: "rejected" }));
    const historyBefore = history.getAll().length;
    const effectsBefore = effects.getHistory().length;
    stage.distill();
    expect(history.getAll().length).toBe(historyBefore);
    expect(effects.getHistory().length).toBe(effectsBefore);
  });

  it("takeBuffer drains and clears (second call empty)", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p1", title: "x", finalStatus: "applied", effect: improvedEffect("p1") }));
    stage.distill();
    const first = stage.takeBuffer();
    expect(first).toHaveLength(1);
    expect(stage.takeBuffer()).toEqual([]);
  });

  it("takeBuffer before distill is empty", () => {
    const { stage } = makeContext();
    expect(stage.takeBuffer()).toEqual([]);
  });

  it("exports discriminated ReflectDraft kinds", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p-ok", title: "ok", finalStatus: "applied", effect: improvedEffect("p-ok") }));
    history.record(seedRecord({ proposalId: "p-bad", title: "bad", finalStatus: "rejected" }));
    const kinds = stage.distill().map(d => (d as ReflectDraft).kind).sort();
    expect(kinds).toEqual(["failure-diagnosis", "success-distill"]);
  });
});
