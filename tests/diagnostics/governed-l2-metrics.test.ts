/**
 * claw-rsi v5.8.0 — governed-L2 metrics suite (design §8 list, 17 cases):
 * 章程锁 2 / T1 5 / T2 4 / T3 3 / T4 3.
 */
import { describe, it, expect, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  appendDivergenceLedger,
  loadDivergenceLedger,
  computeFirstDivergenceKpi,
  evaluateDiagnosisUpgrade,
  recordCardProduction,
  DIVERGENCE_LEDGER_RELPATH,
} from "../../src/diagnostics/first_divergence_kpi";
import type { CardStatLike, DivergenceLedgerEntry } from "../../src/diagnostics/first_divergence_kpi";
import {
  computeHeadroomClosure,
  saveHeadroomSnapshot,
  extractClosureCurve,
} from "../../src/diagnostics/headroom_closure";
import type { HeadroomCard, HeadroomClosureReport } from "../../src/diagnostics/headroom_closure";
import {
  appendAcceptanceCost,
  loadAcceptanceCosts,
  budgetedConvergence,
} from "../../src/diagnostics/budget";
import { assertAutonomyLevel, AUTONOMY_LEVELS } from "../../src/diagnostics/autonomy";
import type { AutonomyAnnotation } from "../../src/diagnostics/autonomy";
import { DIAG_MODE_ENABLED } from "../../src/diagnostics/trace_compare";
import type { RunTrace } from "../../src/diagnostics/trace_compare";
import { RSILoop } from "../../src/rsi_loop";
import { Observer } from "../../src/observer";
import type { ErrorPatternSink } from "../../src/error-pattern-sink";

const tempDirs: string[] = [];
function mkTemp(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-v580-"));
  tempDirs.push(dir);
  return dir;
}
afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ── 章程定位（T0）──────────────────────────────────────────────────────

describe("T0: charter positioning (README / IDENTITY doc lock)", () => {
  it("README carries the governed-L2 declaration, the L3–L5 out-of-scope table and the boundary paragraph (verbatim anchors)", () => {
    const readme = fs.readFileSync(new URL("../../README.md", import.meta.url), "utf8");
    expect(readme).toContain("## Governance Positioning: Governed L2 (v5.8.0)");
    expect(readme).toContain('"A governed L2 self-improvement engine — deliberate, not a race missed."');
    expect(readme).toContain("| L3 | Self-acquired experience | ⛔ out of scope |");
    expect(readme).toContain("| L4 | Deployment-environment adaptation | ⛔ out of scope |");
    expect(readme).toContain("| L5 | Recursive inheritance — revising the improvement mechanism itself | ⛔ out of scope |");
    expect(readme).toContain("**The L3–L5 boundary is a governance choice, not a capability gap.**");
  });

  it("IDENTITY Domain line references the charter boundary (doc lock)", () => {
    const identity = fs.readFileSync(new URL("../../IDENTITY.md", import.meta.url), "utf8");
    expect(identity).toContain(
      "governed L2 (charter: README › Governance Positioning; L3–L5 out of scope, boundary crossing requires charter revision + approval)",
    );
  });
});

// ── T1 首错定位 KPI ────────────────────────────────────────────────────

describe("T1: first-divergence KPI", () => {
  it("ledger is append-only; damaged lines and wrong-shape lines are skipped; missing file reads as [] (never throws)", () => {
    const ws = mkTemp();
    const e1: DivergenceLedgerEntry = { cardId: "epc-1", mode: "clustering", recordedAt: "2026-09-14T00:00:00.000Z" };
    const e2: DivergenceLedgerEntry = {
      cardId: "epc-2",
      mode: "divergence",
      divergence: { divergedAt: "implementation", kind: "step-missing", referenceRunId: "ref-ok" },
      recordedAt: "2026-09-14T00:01:00.000Z",
    };
    const p = appendDivergenceLedger(ws, e1);
    appendDivergenceLedger(ws, e2);
    expect(p).toBe(path.join(ws, DIVERGENCE_LEDGER_RELPATH));
    // append-only：手工追加损坏行与错形状行，不改写既有行
    fs.appendFileSync(p, "{ not json\n");
    fs.appendFileSync(p, JSON.stringify({ foo: 1 }) + "\n");
    const loaded = loadDivergenceLedger(ws);
    expect(loaded).toEqual([e1, e2]);
    expect(fs.readFileSync(p, "utf8").split("\n").filter(Boolean)).toHaveLength(4); // 4 行物理在位（append-only）
    expect(loadDivergenceLedger(path.join(ws, "nope"))).toEqual([]);
  });

  it("接线（ledger 只记录）: rsi_loop records clustering for produced cards; recordCardProduction locates divergence only with pipeline-state + a qualified reference run", () => {
    // (i) loop-level：产卡 → ledger clustering 记录（产卡 trigger/选择零改动）
    const ws = mkTemp();
    const observer = new Observer();
    observer.unregister("healthScore");
    observer.unregister("coverageScore");
    observer.unregister("performanceScore");
    observer.register("healthScore", "mock", () => 0.3);
    observer.register("coverageScore", "mock", () => 0.3);
    observer.register("performanceScore", "mock", () => 0.9);
    const sink: ErrorPatternSink = {
      match: () => [],
      recordHit: () => {},
      store: () => ({ cardId: "epc-loop-1" }),
    };
    const loop = new RSILoop({ observer, errorPatternSink: sink, divergenceLedgerWorkspace: ws });
    const result = loop.runCycle();
    expect(result.success).toBe(true);
    const entries = loadDivergenceLedger(ws);
    expect(entries.length).toBeGreaterThanOrEqual(1);
    expect(entries.every((e) => e.cardId === "epc-loop-1" && e.mode === "clustering")).toBe(true);
    expect(entries[0].divergence).toBeUndefined();

    // (ii) divergence 分支：pipeline-state + 合格参照 run → 锚点记录
    const ws2 = mkTemp();
    const referenceRun: RunTrace = {
      runId: "ref-ok",
      outcome: "passed",
      steps: [
        { substage: "requirements", at: 1_700_000_000_000, gatePassed: true },
        { substage: "implementation", at: 1_700_000_001_000 },
        { substage: "unit-test", at: 1_700_000_002_000, gatePassed: true },
      ],
      sourceFiles: [],
    };
    const div = recordCardProduction(ws2, "epc-div-1", {
      runId: "run-failed-7",
      pipelineState: {
        subStageHistory: [
          { from: "", to: "requirements", timestamp: 1_700_000_000_000, gatePassed: true },
          { from: "requirements", to: "unit-test", timestamp: 1_700_000_001_000, gatePassed: true },
        ],
      },
      referenceRun,
    });
    expect(div.mode).toBe("divergence");
    expect(div.divergence).toEqual({ divergedAt: "implementation", kind: "step-missing", referenceRunId: "ref-ok" });
    expect(loadDivergenceLedger(ws2)).toEqual([div]);

    // 无 context / 参照不合格（非 passed）/ 重建失败 → clustering（不虚构锚点）
    expect(recordCardProduction(ws2, "epc-cl-1", { runId: "r" }).mode).toBe("clustering");
    const unqualified = recordCardProduction(ws2, "epc-cl-2", {
      runId: "r",
      pipelineState: { subStageHistory: [{ from: "", to: "implementation", timestamp: 1 }] },
      referenceRun: { ...referenceRun, outcome: "failed" },
    });
    expect(unqualified.mode).toBe("clustering");
    const rebuildFails = recordCardProduction(ws2, "epc-cl-3", {
      runId: "r",
      pipelineState: {},
      referenceRun,
    });
    expect(rebuildFails.mode).toBe("clustering");
  });

  it("KPI aggregation 口径: hit/avoided/rate; 分母 0 → null（insufficient 诚实空，绝不报 0）", () => {
    const entries: DivergenceLedgerEntry[] = [
      { cardId: "d1", mode: "divergence", recordedAt: "t" },
      { cardId: "d2", mode: "divergence", recordedAt: "t" },
      { cardId: "c1", mode: "clustering", recordedAt: "t" },
    ];
    const stats: CardStatLike[] = [
      { cardId: "d1", hitCount: 3, avoidedCount: 2 },
      { cardId: "d2", hitCount: 2, avoidedCount: 0 },
      { cardId: "c1", hitCount: 4, avoidedCount: 4 },
    ];
    const kpi = computeFirstDivergenceKpi(entries, stats);
    expect(kpi.totalDivergenceCards).toBe(2);
    expect(kpi.hitDivergenceCards).toBe(2);
    expect(kpi.rootCauseHits).toBe(1);
    expect(kpi.rootCauseHitRate).toBe(0.5);
    expect(kpi.clusteringBaselineRate).toBe(1);
    expect(kpi.verdict).toBe("below-baseline");

    // 无任何回写 → 两侧 rate null → insufficient（不是 0）
    const empty = computeFirstDivergenceKpi(entries, []);
    expect(empty.hitDivergenceCards).toBe(0);
    expect(empty.rootCauseHitRate).toBeNull();
    expect(empty.clusteringBaselineRate).toBeNull();
    expect(empty.verdict).toBe("insufficient");
  });

  it("upgrade eligibility 四条件逐条（样本/基线/回写覆盖/归因覆盖）——全满足才 eligible", () => {
    const kpiPass = {
      totalDivergenceCards: 10,
      hitDivergenceCards: 4,
      rootCauseHits: 3,
      rootCauseHitRate: 0.75,
      clusteringBaselineRate: 0.5,
      verdict: "at-or-above-baseline" as const,
    };
    const ids = ["a", "b", "c", "d"];
    const evidencePass = {
      divergenceCardIds: ids,
      stats: [
        { cardId: "a", hitCount: 2, avoidedCount: 2, pathAttribution: "run-9" },
        { cardId: "b", hitCount: 1, avoidedCount: 1, pathAttribution: "run-8" },
        { cardId: "c", hitCount: 1, avoidedCount: 0, pathAttribution: "run-7" },
        { cardId: "d", hitCount: 0, avoidedCount: 0 },
      ],
    };
    expect(evaluateDiagnosisUpgrade(kpiPass, evidencePass)).toEqual({ eligible: true, reasons: [] });

    // ① 样本量
    const small = evaluateDiagnosisUpgrade({ ...kpiPass, totalDivergenceCards: 9 }, evidencePass);
    expect(small.eligible).toBe(false);
    expect(small.reasons.some((r) => r.includes("sample"))).toBe(true);
    // ② ≥ 基线（任一侧 null → 不 eligible；低于基线 → 不 eligible）
    const nullRate = evaluateDiagnosisUpgrade({ ...kpiPass, rootCauseHitRate: null }, evidencePass);
    expect(nullRate.reasons.some((r) => r.includes("null"))).toBe(true);
    const below = evaluateDiagnosisUpgrade({ ...kpiPass, rootCauseHitRate: 0.4 }, evidencePass);
    expect(below.reasons.some((r) => r.includes("below clustering baseline"))).toBe(true);
    // ③ 回写覆盖（缺卡计 0——无回写 = 无数据）
    const lowWriteback = evaluateDiagnosisUpgrade(kpiPass, {
      divergenceCardIds: ids,
      stats: [{ cardId: "a", hitCount: 1, avoidedCount: 1, pathAttribution: "run-9" }],
    });
    expect(lowWriteback.reasons.some((r) => r.includes("writeback coverage"))).toBe(true);
    // ④ 归因覆盖
    const lowAttribution = evaluateDiagnosisUpgrade(kpiPass, {
      divergenceCardIds: ids,
      stats: [
        { cardId: "a", hitCount: 2, avoidedCount: 2, pathAttribution: "run-9" },
        { cardId: "b", hitCount: 1, avoidedCount: 1 },
        { cardId: "c", hitCount: 1, avoidedCount: 0 },
        { cardId: "d", hitCount: 1, avoidedCount: 0 },
      ],
    });
    expect(lowAttribution.reasons.some((r) => r.includes("pathAttribution"))).toBe(true);
    // 覆盖率阈值可注入（待校准面）
    expect(evaluateDiagnosisUpgrade(kpiPass, evidencePass, { minWritebackCoverage: 0.9 }).eligible).toBe(false);
  });

  it("eligible ≠ enabled：判定只产出资格与理由，DIAG_MODE_ENABLED 保持 false（不翻转任何开关）", () => {
    expect(DIAG_MODE_ENABLED).toBe(false);
    const result = evaluateDiagnosisUpgrade(
      {
        totalDivergenceCards: 12,
        hitDivergenceCards: 2,
        rootCauseHits: 2,
        rootCauseHitRate: 1,
        clusteringBaselineRate: 0.5,
        verdict: "at-or-above-baseline",
      },
      {
        divergenceCardIds: ["a", "b"],
        stats: [
          { cardId: "a", hitCount: 1, avoidedCount: 1, pathAttribution: "run-1" },
          { cardId: "b", hitCount: 1, avoidedCount: 1, pathAttribution: "run-2" },
        ],
      },
    );
    expect(result.eligible).toBe(true);
    expect(Object.keys(result).sort()).toEqual(["eligible", "reasons"]); // 形状锁：无 enabled 字段
    expect(DIAG_MODE_ENABLED).toBe(false); // 判定后仍不翻转
  });
});

// ── T2 余量封顶曲线 ────────────────────────────────────────────────────

describe("T2: headroom closure", () => {
  const NOW = new Date("2026-09-14T00:00:00.000Z");
  const RECENT = "2026-09-13T00:00:00.000Z";
  const STALE = "2026-01-01T00:00:00.000Z";

  it("分类别聚合（Σavoided/Σhit 归一化）+ dataIntegrity", () => {
    const cards: HeadroomCard[] = [
      { cardId: "r1", rootCauseCategory: "regression", hitCount: 3, avoidedCount: 3, lastHitAt: RECENT, pathAttribution: "run-1" },
      { cardId: "r2", rootCauseCategory: "regression", hitCount: 1, avoidedCount: 1, lastHitAt: RECENT },
      { cardId: "c1", rootCauseCategory: "config", hitCount: 2, avoidedCount: 0, lastHitAt: RECENT },
    ];
    const report = computeHeadroomClosure(cards, { now: NOW });
    expect(report.generatedAt).toBe(NOW.toISOString());
    expect(report.byCategory.map((c) => c.category)).toEqual(["config", "regression"]);
    const regression = report.byCategory[1];
    expect(regression).toMatchObject({ cards: 2, activeCards: 2, hits: 4, avoided: 4, closureRate: 1, trend: "closing" });
    const config = report.byCategory[0];
    expect(config.closureRate).toBe(0);
    expect(config.trend).toBe("open");
    expect(report.overall).toMatchObject({ category: "overall", cards: 3, hits: 6, avoided: 4 });
    expect(report.overall.closureRate).toBeCloseTo(4 / 6);
    expect(report.dataIntegrity).toEqual({ cardsTotal: 3, cardsWithHits: 3, cardsWithAttribution: 1 });
  });

  it("trend 四态：insufficient（无 hit）/ capped（封顶 + 全静默）/ closing（封顶 + 近期 hit）/ open", () => {
    const cards: HeadroomCard[] = [
      { cardId: "x1", rootCauseCategory: "insufficient-cat", hitCount: 0, avoidedCount: 0, lastHitAt: RECENT },
      { cardId: "x2", rootCauseCategory: "capped-cat", hitCount: 5, avoidedCount: 5, lastHitAt: STALE },
      { cardId: "x3", rootCauseCategory: "capped-cat", hitCount: 2, avoidedCount: 1 }, // 无 lastHitAt → 视为静默
      { cardId: "x4", rootCauseCategory: "closing-cat", hitCount: 5, avoidedCount: 5, lastHitAt: RECENT },
      { cardId: "x5", rootCauseCategory: "open-cat", hitCount: 10, avoidedCount: 2, lastHitAt: RECENT },
    ];
    const report = computeHeadroomClosure(cards, { now: NOW });
    const byCat = new Map(report.byCategory.map((c) => [c.category, c]));
    expect(byCat.get("insufficient-cat")!.trend).toBe("insufficient");
    expect(byCat.get("insufficient-cat")!.closureRate).toBeNull();
    expect(byCat.get("capped-cat")!.trend).toBe("capped");
    expect(byCat.get("capped-cat")!.closureRate).toBeCloseTo(6 / 7);
    expect(byCat.get("closing-cat")!.trend).toBe("closing");
    expect(byCat.get("open-cat")!.trend).toBe("open");
  });

  it("快照落盘（append-only 目录）+ 曲线提取（纯函数，零新采集）", () => {
    const ws = mkTemp();
    const r1 = computeHeadroomClosure(
      [{ cardId: "a", rootCauseCategory: "regression", hitCount: 2, avoidedCount: 1, lastHitAt: RECENT }],
      { now: "2026-09-13T00:00:00.000Z" },
    );
    const r2 = computeHeadroomClosure(
      [{ cardId: "a", rootCauseCategory: "regression", hitCount: 4, avoidedCount: 3, lastHitAt: RECENT }],
      { now: "2026-09-14T00:00:00.000Z" },
    );
    const p1 = saveHeadroomSnapshot(ws, r1);
    const p2 = saveHeadroomSnapshot(ws, r2);
    expect(p1).not.toBe(p2);
    expect(JSON.parse(fs.readFileSync(p1, "utf8"))).toEqual(r1);
    const curve = extractClosureCurve([r1, r2]);
    expect(curve).toEqual([
      { at: "2026-09-13T00:00:00.000Z", category: "regression", closureRate: 0.5 },
      { at: "2026-09-14T00:00:00.000Z", category: "regression", closureRate: 0.75 },
    ]);
  });

  it("mem 契约 vendored 快照源码锁（T1/T2 消费的字段名 + 来源锚 + protocol v4.3.2 变体头）", () => {
    const snap = fs.readFileSync(
      new URL("../fixtures/mem-v780-contract-section6.snapshot.md", import.meta.url),
      "utf8",
    );
    expect(snap).toContain("Source: claw-mem/docs/contracts/error-card-injection-contract.md");
    expect(snap).toContain("protocol v4.3.2");
    // T1/T2 聚合字段的权威锚（§3 写回面 + §6 additive 面）
    expect(snap).toContain("hitCount+1");
    expect(snap).toContain("lastHitAt");
    expect(snap).toContain('cardType?: "error-pattern" | "success-strategy"');
    expect(snap).toContain("queryErrorPatternCards");
    expect(snap).toContain("recordErrorPatternHit");
    expect(snap).toContain("pathAttribution");
    expect(snap).toContain("lifecycle?:");
    expect(snap).toContain("stableRuns");
    expect(snap).toContain("### 6.3");
  });
});

// ── T3 acceptanceCost 预算核算 ─────────────────────────────────────────

describe("T3: acceptanceCost budget", () => {
  it("cost 记录 append-only（一卡一记录，损坏行跳过，读取不炸）", () => {
    const ws = mkTemp();
    const rec1 = { cardId: "epc-1", cycles: 3, attempts: 5, recordedAt: "2026-09-14T00:00:00.000Z" };
    const rec2 = { cardId: "epc-2", cycles: 1, attempts: 1, tokens: 1200, wallClockMs: 3000, recordedAt: "2026-09-14T00:01:00.000Z" };
    const p = appendAcceptanceCost(ws, rec1);
    appendAcceptanceCost(ws, rec2);
    fs.appendFileSync(p, "corrupt\n");
    expect(loadAcceptanceCosts(ws)).toEqual([rec1, rec2]);
    expect(loadAcceptanceCosts(path.join(ws, "nope"))).toEqual([]);
  });

  it("成本升 × 封顶不动 → pendingReview；paused / consecutiveIdleRounds 沿用 convergeCheck 语义", () => {
    const history = [
      { effective: false, costByCategory: { regression: 10, config: 5, build: 4 }, closureByCategory: { regression: 0.3, config: 0.1, build: 0.5 } },
      { effective: false, costByCategory: { regression: 12, config: 5, build: 4 }, closureByCategory: { regression: 0.31, config: 0.2, build: 0.5 } },
      { effective: false, costByCategory: { regression: 15, config: 5, build: 5 }, closureByCategory: { regression: 0.305, config: 0.3, build: 0.5 } },
    ];
    const out = budgetedConvergence(history);
    // regression: 严格递增 10<12<15 × 封顶不动 |0.305-0.3|<0.02 → 入待审
    // build: 非严格递增但增幅 (5-4)/4=0.25 > 0.1 × 封顶不动 → 入待审
    // config: 成本不动 × closure 移动 → 不入
    expect(out.pendingReview).toEqual(["build", "regression"]);
    expect(out.paused).toBe(true);
    expect(out.consecutiveIdleRounds).toBe(3);
  });

  it("数据缺失不标记（宁可漏报不误报）：closure null / 类别缺席 / 封顶移动 任一 → 不入 pendingReview", () => {
    const history = [
      { effective: true, costByCategory: { a: 1, b: 1 }, closureByCategory: { a: 0.1, b: null as number | null } },
      { effective: false, costByCategory: { a: 2, b: 2, c: 2 }, closureByCategory: { a: 0.1, b: 0.1, c: 0.1 } },
      { effective: false, costByCategory: { a: 3, b: 3, c: 3 }, closureByCategory: { a: 0.5, b: 0.2, c: 0.1 } },
    ];
    const out = budgetedConvergence(history);
    expect(out.pendingReview).toEqual([]); // a: 封顶移动；b: 窗内 null；c: 类别缺席
    expect(budgetedConvergence([]).pendingReview).toEqual([]);
    expect(budgetedConvergence([{ effective: false }]).paused).toBe(false);
  });
});

// ── T4 autonomyLevel 治理标注 ──────────────────────────────────────────

describe("T4: autonomyLevel annotation (fail-closed)", () => {
  it("undefined 收（旧数据零迁移，不虚构具体级）；L1/L2 收", () => {
    const missing = assertAutonomyLevel(undefined);
    expect(missing.ok).toBe(true);
    expect("annotation" in missing).toBe(false);
    for (const level of ["L1", "L2"] as const) {
      const res = assertAutonomyLevel({ level });
      expect(res.ok).toBe(true);
      if (res.ok) expect(res.annotation).toEqual({ level });
    }
  });

  it("level 越界拒；targetLevel 无审批引用拒；非法 targetLevel 拒", () => {
    const outOfRange = assertAutonomyLevel({ level: "L3" } as unknown as AutonomyAnnotation);
    expect(outOfRange.ok).toBe(false);
    if (!outOfRange.ok) expect(outOfRange.reason).toContain("out of governed range");

    const noApproval = assertAutonomyLevel({ level: "L1", targetLevel: "L4" });
    expect(noApproval.ok).toBe(false);
    if (!noApproval.ok) expect(noApproval.reason).toContain("approval");

    const blankApproval = assertAutonomyLevel({ level: "L1", targetLevel: "L4", approvalRef: "   " });
    expect(blankApproval.ok).toBe(false);

    const invalidTarget = assertAutonomyLevel({
      level: "L1",
      targetLevel: "L6",
      approvalRef: "x",
    } as unknown as AutonomyAnnotation);
    expect(invalidTarget.ok).toBe(false);
    if (!invalidTarget.ok) expect(invalidTarget.reason).toContain("invalid targetLevel");
  });

  it("targetLevel + 非空审批引用 → 收并记录（审计：被治理的路线图，非默认滑移）", () => {
    expect(AUTONOMY_LEVELS).toEqual(["L1", "L2", "L3", "L4", "L5"]);
    const annotation: AutonomyAnnotation = {
      level: "L2",
      targetLevel: "L5",
      approvalRef: "charter-revision-2026-001 (Peter)",
    };
    const res = assertAutonomyLevel(annotation);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.annotation).toEqual(annotation); // approvalRef 即审计记录
  });
});
