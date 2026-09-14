/**
 * claw-rsi v5.6.0 — ErrorPatternSink / MemoryManagerSink / rsi_loop 接线测试
 * 策略：MemoryManagerSink 经构造注入同构 mock（不触碰真实 claw-mem workspace）；
 * rsi_loop 接线注入 fake sink 验证调用序列与降级。
 */

import { describe, it, expect, vi } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { MemoryManagerSink } from "../src/error-pattern-sink.js";
import type { ErrorPatternSink } from "../src/error-pattern-sink.js";
import { Observer } from "../src/observer.js";
import { RSILoop } from "../src/rsi_loop.js";
import { ReflectStage } from "../src/reflect-stage.js";
import { HistoryStore } from "../src/history-store.js";
import { EffectTracker } from "../src/effect-tracker.js";
import type { AnalysisReport } from "../src/analyzer.js";
import type { HistoryRecord } from "../src/history-store.js";

// ---------------------------------------------------------------------------
// MemoryManagerSink — 委托正确性（mock 注入）
// ---------------------------------------------------------------------------

describe("MemoryManagerSink (v5.6.0)", () => {
  const mm = {
    matchErrorPattern: vi.fn(),
    recordErrorPatternHit: vi.fn(),
    storeErrorPatternCard: vi.fn(),
  };

  const sink = new MemoryManagerSink(mm);

  it("match maps manager cards to minimal ErrorPatternMatch shape", () => {
    mm.matchErrorPattern.mockReturnValue([
      { cardId: "epc-1", errorSignature: { symptom: "health dropped", trigger: "x" } },
      { cardId: "epc-2", errorSignature: { symptom: "coverage dropped", trigger: "y" } },
    ]);
    const hits = sink.match("health dropped", 2);
    expect(mm.matchErrorPattern).toHaveBeenCalledWith("health dropped", 2);
    expect(hits).toEqual([
      { cardId: "epc-1", symptom: "health dropped" },
      { cardId: "epc-2", symptom: "coverage dropped" },
    ]);
  });

  it("match defaults topK to 3", () => {
    mm.matchErrorPattern.mockReturnValue([]);
    sink.match("q");
    expect(mm.matchErrorPattern).toHaveBeenCalledWith("q", 3);
  });

  it("recordHit delegates with avoided:false (recurrence observed, not avoided)", () => {
    sink.recordHit("epc-1");
    expect(mm.recordErrorPatternHit).toHaveBeenCalledWith("epc-1", { avoided: false });
  });

  it("store fills provenance.source = rsi:analyze and passes schema fields", () => {
    mm.storeErrorPatternCard.mockReturnValue({ ok: true, cardId: "epc-9" });
    const ret = sink.store({
      errorSignature: { trigger: "t", symptom: "s" },
      rootCauseCategory: "state-defect",
      resolution: "resolution text long enough",
      verification: "verify-cmd",
    });
    expect(mm.storeErrorPatternCard).toHaveBeenCalledWith({
      errorSignature: { trigger: "t", symptom: "s" },
      rootCauseCategory: "state-defect",
      resolution: "resolution text long enough",
      verification: "verify-cmd",
      provenance: { source: "rsi:analyze" },
    });
    // v5.8.0 additive：ok + cardId 回传（T1 ledger 数据链）；失败/禁用 → null
    expect(ret).toEqual({ cardId: "epc-9" });
    mm.storeErrorPatternCard.mockReturnValue({ ok: false, reason: "denied" });
    expect(sink.store({
      errorSignature: { trigger: "t", symptom: "s" },
      rootCauseCategory: "state-defect",
      resolution: "resolution text long enough",
    })).toBeNull();
  });

  it("default-connect sink is inert under NODE_ENV=test (never writes shared workspace)", () => {
    // 回归守卫：vitest 跑全 suite 时大量真实 runCycle 集成测试以默认直连构造本 sink，
    // 未守卫曾把 6 张垃圾卡 + 2 条 rejection 写入 ~/.openclaw/workspace/memory/。
    const direct = new MemoryManagerSink();
    expect(direct.match("health dropped")).toEqual([]);
    expect(() => direct.store({
      errorSignature: { trigger: "t", symptom: "s" },
      rootCauseCategory: "state-defect",
      resolution: "resolution text long enough",
    })).not.toThrow();
    expect(() => direct.recordHit("epc-any")).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// rsi_loop 接线 — extractErrorPatterns → sink 序列（fake sink 注入）
// ---------------------------------------------------------------------------

type ErrorSinkHarness = {
  sink: ErrorPatternSink;
  calls: string[];
  stored: unknown[];
};

/** 模块级 sink harness（接线与 T4 reflect 两个 describe 共用） */
function makeSink(): ErrorSinkHarness & { matchResults: Array<{ cardId: string; symptom: string }> } {
  const calls: string[] = [];
  const stored: unknown[] = [];
  const harness = {
    sink: {} as ErrorPatternSink,
    calls,
    stored,
    matchResults: [] as Array<{ cardId: string; symptom: string }>,
  };
  harness.sink = {
    match: (q: string) => {
      calls.push(`match:${q}`);
      return harness.matchResults;
    },
    recordHit: (id: string) => { calls.push(`hit:${id}`); },
    // v5.8.0 接口演进：store 返回 { cardId } | null（此 harness 不发 cardId → 不触发 ledger 记录）
    store: (draft) => { calls.push("store"); stored.push(draft); return null; },
  };
  return harness;
}

describe("RSILoop error-pattern card emission (v5.6.0)", () => {

  const unhealthyLoop = (sink: ErrorPatternSink): RSILoop => {
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "mock", () => 0.3);       // critical（gap 57%）
    observer.register("coverageScore", "mock", () => 0.3);
    observer.register("performanceScore", "mock", () => 0.9);  // healthy
    return new RSILoop({ observer, errorPatternSink: sink });
  };

  it("emits cards after analyze: stores drafts when no match", () => {
    const h = makeSink();
    const loop = unhealthyLoop(h.sink);
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(h.calls.filter(c => c === "store").length).toBeGreaterThanOrEqual(1);
    expect(h.calls.filter(c => c.startsWith("hit:"))).toEqual([]);
    // stored draft 结构完整
    const draft = h.stored[0] as { rootCauseCategory: string; errorSignature: { trigger: string } };
    expect(draft.rootCauseCategory).toBeDefined();
  });

  it("records hit (edit-on-recur) instead of storing when match found", () => {
    const h = makeSink() as { sink: ErrorPatternSink; calls: string[]; stored: unknown[]; matchResults: Array<{ cardId: string; symptom: string }> };
    h.matchResults = [{ cardId: "epc-existing", symptom: "same symptom" }];
    const loop = unhealthyLoop(h.sink);
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(h.calls).toContain("hit:epc-existing");
    expect(h.calls.filter(c => c === "store")).toEqual([]);
  });

  it("degrades per-card: sink failure warns and does not break the cycle", () => {
    const failing = {
      match: () => { throw new Error("backend down"); },
      recordHit: () => {},
      store: () => null,
    };
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const loop = unhealthyLoop(failing);
      const result = loop.runCycle();
      expect(result.success).toBe(true);
      expect(result.stageFailed).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("error-pattern sink failed"));
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("backend down"));
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("emits nothing when no critical findings", () => {
    const h = makeSink();
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "mock", () => 0.99);
    observer.register("coverageScore", "mock", () => 0.99);
    observer.register("performanceScore", "mock", () => 0.99);
    const loop = new RSILoop({ observer, errorPatternSink: h.sink });
    const result = loop.runCycle();
    expect(result.success).toBe(true);
    expect(h.calls).toEqual([]);
  });

  it("exposes emission method for direct use with arbitrary reports", () => {
    const h = makeSink();
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "mock", () => 0.99);
    observer.register("coverageScore", "mock", () => 0.99);
    observer.register("performanceScore", "mock", () => 0.99);
    const loop = new RSILoop({ observer, errorPatternSink: h.sink });

    const report: AnalysisReport = {
      summary: "1 critical",
      findings: [{
        metric: "healthScore",
        value: 0.3,
        threshold: 0.7,
        message: "healthScore = 0.300 is below threshold 0.70 (gap=57%)",
        severity: "critical",
        suggestedFix: "Investigate and resolve critical health degradation.",
      }],
    };
    loop._emitErrorPatternCards(report);
    expect(h.calls.filter(c => c === "store")).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// v5.6.0 T4 — reflect 接线：failure-diagnosis 草稿 → 出卡 extraSignals
// ---------------------------------------------------------------------------

describe("RSILoop reflect → error-pattern cards (v5.6.0 T4)", () => {
  const healthyObserver = (): Observer => {
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "mock", () => 0.99);
    observer.register("coverageScore", "mock", () => 0.99);
    observer.register("performanceScore", "mock", () => 0.99);
    return observer;
  };

  const seedRejected = (): ReflectStage => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-t4-"));
    const history = new HistoryStore(path.join(dir, "history.json"));
    const effects = new EffectTracker(path.join(dir, "effects.json"), 7);
    history.record({
      proposalId: "p-r1",
      title: "proposal p1 被窗口回归吸收（mem 反向恶化）",
      targetModule: "mem",
      action: "tune",
      risk: "high",
      finalStatus: "rejected",
      effect: null,
      addedToQueueAt: Date.now(),
      appliedAt: null,
      verifiedAt: null,
      recordedAt: Date.now(),
    } as HistoryRecord);
    return new ReflectStage({ history, effects });
  };

  it("stores a diagnosis card when reflect distills a failure (no critical findings)", () => {
    const h = makeSink();
    const loop = new RSILoop({
      observer: healthyObserver(),
      errorPatternSink: h.sink,
      reflectStage: seedRejected(),
    });
    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.stageFailed).toBeNull();
    // healthy observer → 唯一卡来自 reflect failure-diagnosis（extraSignals 汇入 analyze 出口）
    expect(h.calls.filter(c => c === "store")).toHaveLength(1);
    expect(h.calls.filter(c => c.startsWith("hit:"))).toEqual([]);
    const draft = h.stored[0] as { errorSignature: { symptom: string }; rootCauseCategory: string };
    expect(draft.errorSignature.symptom).toContain("窗口回归");
    expect(draft.rootCauseCategory).toBe("transition-judgment"); // 自由文本 → 保守默认
  });

  it("reflect distillation failure warns and does not break the cycle", () => {
    const failing = new ReflectStage({
      history: { getAll: () => { throw new Error("history store exploded"); } } as unknown as HistoryStore,
      effects: {} as unknown as EffectTracker,
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const h = makeSink();
      const loop = new RSILoop({
        observer: healthyObserver(),
        errorPatternSink: h.sink,
        reflectStage: failing,
      });
      const result = loop.runCycle();
      expect(result.success).toBe(true);
      expect(result.stageFailed).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("reflect stage failed"));
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("history store exploded"));
    } finally {
      warnSpy.mockRestore();
    }
  });
});
