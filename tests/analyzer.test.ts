import { describe, it, expect } from "vitest";
import { Analyzer } from "../src/analyzer";
import { extractErrorPatterns, MAX_CARDS_PER_CYCLE, METRIC_CARD_MAP } from "../src/analyzer";
import { Observer } from "../src/observer";

describe("Analyzer", () => {
  it("analyze returns report with summary", () => {
    const obs = new Observer();
    const snap = obs.collect();
    const analyzer = new Analyzer();
    const report = analyzer.analyze(snap);
    expect(report.summary).toBeDefined();
    expect(report.findings).toBeDefined();
    expect(Array.isArray(report.findings)).toBe(true);
  });

  it("findings have required fields", () => {
    const obs = new Observer();
    const snap = obs.collect();
    const report = new Analyzer().analyze(snap);
    for (const f of report.findings) {
      expect(f.metric).toBeDefined();
      expect(f.severity).toBeDefined();
      expect(f.message).toBeDefined();
    }
  });
});

// ===========================================================================
// v5.6.0 — extractErrorPatterns 规则式提取（纯函数）
// ===========================================================================

describe("extractErrorPatterns (v5.6.0)", () => {
  const criticalFinding = (metric: string, extra: Partial<{
    value: number;
    threshold: number;
    message: string;
    suggestedFix: string;
  }> = {}) => ({
    metric,
    value: extra.value ?? 0.3,
    threshold: extra.threshold ?? 0.7,
    message: extra.message ?? `${metric} = 0.300 is below threshold 0.70 (gap=57%)`,
    severity: "critical" as const,
    suggestedFix: extra.suggestedFix ?? "Investigate and resolve critical degradation.",
  });

  const report = (findings: unknown[]) => ({ findings, summary: "s" });

  it("extracts cards only from critical findings", () => {
    const reportWithMixed = report([
      criticalFinding("healthScore"),
      { ...criticalFinding("coverageScore"), severity: "warning" as const },
      { ...criticalFinding("performanceScore"), severity: "info" as const },
    ]);
    const cards = extractErrorPatterns(reportWithMixed as never);
    expect(cards).toHaveLength(1);
    expect(cards[0].errorSignature.symptom).toContain("healthScore");
  });

  it("maps trigger/rootCauseCategory per METRIC_CARD_MAP", () => {
    const cards = extractErrorPatterns(report([criticalFinding("healthScore")]) as never);
    expect(cards[0].errorSignature.trigger).toContain("healthScore");
    expect(cards[0].errorSignature.trigger).toContain("阈值");
    // 启发式：health → state-defect（系统状态未保持）
    expect(cards[0].rootCauseCategory).toBe("state-defect");
    expect(cards[0].resolution).toBe(criticalFinding("healthScore").suggestedFix);
  });

  it("maps unknown metrics to transition-judgment (default)", () => {
    const cards = extractErrorPatterns(report([criticalFinding("evasiveMetric")]) as never);
    expect(cards[0].rootCauseCategory).toBe("transition-judgment");
  });

  it("exposes configurable METRIC_CARD_MAP with documented heuristics", () => {
    expect(METRIC_CARD_MAP).toEqual({
      healthScore: "state-defect",
      coverageScore: "skill-defect",
      performanceScore: "skill-defect",
    });
    // 可配置：调用方可覆盖默认映射
    METRIC_CARD_MAP.healthScore = "skill-defect";
    const cards = extractErrorPatterns(report([criticalFinding("healthScore")]) as never);
    expect(cards[0].rootCauseCategory).toBe("skill-defect");
    METRIC_CARD_MAP.healthScore = "state-defect"; // restore
  });

  it("pads short resolutions to claw-mem length gate (≥20 chars)", () => {
    const cards = extractErrorPatterns(report([criticalFinding("healthScore", { suggestedFix: "短建议" })]) as never);
    expect(cards[0].resolution.length).toBeGreaterThanOrEqual(20);
    expect(cards[0].resolution).toContain("目标阈值");
  });

  it("caps output at MAX_CARDS_PER_CYCLE by candidate order", () => {
    const findings = ["a", "b", "c", "d", "e"].map(m => criticalFinding(m));
    const cards = extractErrorPatterns(report(findings) as never);
    expect(cards.length).toBeLessThanOrEqual(MAX_CARDS_PER_CYCLE);
    expect(cards).toHaveLength(3);
  });

  it("is pure — no output when no critical findings or extra signals", () => {
    expect(extractErrorPatterns(report([criticalFinding("healthScore")]) as never).length).toBe(1);
    expect(extractErrorPatterns(report([]) as never)).toEqual([]);
  });

  it("includes extraSignals (reflect failure diagnoses) as candidates", () => {
    const cards = extractErrorPatterns(
      report([criticalFinding("coverageScore")]) as never,
      [{ content: "proposal p1 被窗口回归吸收（mem 反向恶化）", relatedProposalIds: ["p1"] }],
    );
    expect(cards).toHaveLength(2);
    const diag = cards[1];
    expect(diag.errorSignature.symptom).toContain("窗口回归");
    expect(diag.errorSignature.trigger).toContain("p1");
    expect(diag.rootCauseCategory).toBe("transition-judgment"); // 自由文本无法规则推断 → 保守默认
    expect(diag.resolution.length).toBeGreaterThanOrEqual(20);
  });
});
