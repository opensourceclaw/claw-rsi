/**
 * Analyzer — Detects failure patterns and improvement opportunities
 * from a HealthSnapshot.
 *
 * v0.1 applies simple threshold-based heuristics to the three built-in
 * metrics.  v1.0+ will incorporate metacognitive signals (meta-d',
 * M-ratio) and training-curve analysis from claw-rl.
 */

import { HealthSnapshot } from "./observer.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** How urgent a finding is. */
export type Severity = "info" | "warning" | "critical";

/** A single finding — either a problem or an opportunity. */
export interface Finding {
  /** The metric that triggered this finding. */
  metric: string;
  /** The current value of the metric. */
  value: number;
  /** The threshold that was violated (if applicable). */
  threshold: number;
  /** Human-readable description. */
  message: string;
  /** Urgency level. */
  severity: Severity;
  /** Suggested remediation. */
  suggestedFix: string;
}

/** Output of one analysis pass. */
export interface AnalysisReport {
  /** All findings from this analysis. */
  findings: Finding[];
  /** One-line summary string. */
  summary: string;
}

// ---------------------------------------------------------------------------
// v5.6.0 — 错误模式卡产出（claw-mem 协同；规则式初版，无 LLM）
// ---------------------------------------------------------------------------

/** rsi 侧四枚举字面量，与 claw-mem RootCauseCategory 同构（防漂移锚；顶层不导出，见设计 #2b） */
export type RootCauseCategoryLiteral =
  | "skill-defect"
  | "state-defect"
  | "invocation-timing"
  | "transition-judgment";

/** reflect 失败诊断载荷（T4 distill 产出，T3 起先定义供出卡消费） */
export interface FailureDiagnosis {
  content: string;
  relatedProposalIds?: string[];
}

/** rsi 侧错误模式卡草稿（与 claw-mem ErrorPatternCardInput 同构；provenance 由适配层填） */
export interface ErrorPatternCardDraft {
  errorSignature: { trigger: string; symptom: string };
  rootCauseCategory: RootCauseCategoryLiteral;
  resolution: string;
  verification?: string;
}

/** 周期产出上限（防噪声） */
export const MAX_CARDS_PER_CYCLE = 3;

/** resolution 最短长度（claw-mem 侧 ≥20 校验门槛；不足时补齐语境，保证不静默丢卡） */
export const MIN_CARD_RESOLUTION_LENGTH = 20;

/**
 * metric → rootCauseCategory 启发式映射表（v5.6.0 规则初版，导出可配置——Friday 裁决 #4 附条件）。
 * 默认映射启发式依据：
 * - healthScore → state-defect：健康分下降多为系统状态未保持（服务/模块/配置漂移），非技能缺口；
 * - coverageScore → skill-defect：覆盖不足是测试技能缺口（未覆盖关键路径/边界）；
 * - performanceScore → skill-defect：性能劣化多为实现/调优技能缺口（hot-path、并发、缓存）；
 * - 其余度量 → transition-judgment：未知场景保守归迁移/衔接判断问题，不武断指技能或状态。
 */
export const METRIC_CARD_MAP: Record<string, RootCauseCategoryLiteral> = {
  healthScore: "state-defect",
  coverageScore: "skill-defect",
  performanceScore: "skill-defect",
};

const DEFAULT_CARD_CATEGORY: RootCauseCategoryLiteral = "transition-judgment";

/**
 * v6.13.0 (Mem-RSI 2.4) — 源链接的出卡条目：draft 之外携带来路，供 propose 阶段
 * 把 SIM attempt 记到"对应提案的那张卡"上（finding 卡 ↔ metric；diagnosis 卡无
 * 对应提案，不参与 attempt 预注册）。
 */
export interface ErrorPatternEntry {
  draft: ErrorPatternCardDraft;
  source:
    | { kind: "finding"; metric: string }
    | { kind: "diagnosis" };
}

/**
 * 规则式提取错误模式卡（纯函数无副作用——查重/存储归 ErrorPatternSink）：
 * 候选 = critical findings ∪ extraSignals（reflect 失败诊断，T4 接入）；
 * 每候选至多 1 张，周期上限 MAX_CARDS_PER_CYCLE，超出按候选序截断。
 */
export function extractErrorPatterns(
  report: AnalysisReport,
  extraSignals: FailureDiagnosis[] = [],
): ErrorPatternCardDraft[] {
  return extractErrorPatternEntries(report, extraSignals).map(entry => entry.draft);
}

/** v6.13.0 — 同 extractErrorPatterns 的候选序/上限，额外保留源链接（additive）。 */
export function extractErrorPatternEntries(
  report: AnalysisReport,
  extraSignals: FailureDiagnosis[] = [],
): ErrorPatternEntry[] {
  const criticalFindings = report.findings.filter(f => f.severity === "critical");
  const candidates: Array<
    { kind: "finding"; finding: Finding } | { kind: "diagnosis"; diagnosis: FailureDiagnosis }
  > = [
    ...criticalFindings.map(finding => ({ kind: "finding" as const, finding })),
    ...extraSignals.map(diagnosis => ({ kind: "diagnosis" as const, diagnosis })),
  ];

  const entries: ErrorPatternEntry[] = [];
  for (const c of candidates) {
    if (entries.length >= MAX_CARDS_PER_CYCLE) break;
    if (c.kind === "finding") {
      const draft = draftFromFinding(c.finding);
      if (draft) entries.push({ draft, source: { kind: "finding", metric: c.finding.metric } });
    } else {
      const draft = draftFromDiagnosis(c.diagnosis);
      if (draft) entries.push({ draft, source: { kind: "diagnosis" } });
    }
  }
  return entries;
}

function draftFromFinding(f: Finding): ErrorPatternCardDraft | null {
  const category = METRIC_CARD_MAP[f.metric] ?? DEFAULT_CARD_CATEGORY;
  let resolution = f.suggestedFix;
  if (resolution.length < MIN_CARD_RESOLUTION_LENGTH) {
    // claw-mem 门槛 ≥20 字符：不足时拼装目标/当前值语境，保证不因长度静默丢卡
    resolution = `${resolution}（目标阈值 ${f.threshold.toFixed(2)}，当前 ${f.value.toFixed(2)}）`;
  }
  return {
    errorSignature: {
      // 稳定可复现语境：metric 持续低于阈值（暗示近期该度量相关改动后触发）
      trigger: `${f.metric} 持续低于阈值 ${f.threshold.toFixed(2)}（近期 ${f.metric} 相关改动后）`,
      symptom: f.message,
    },
    rootCauseCategory: category,
    resolution,
  };
}

function draftFromDiagnosis(d: FailureDiagnosis): ErrorPatternCardDraft | null {
  // 自由文本无法规则推断 metric/分类 → 保守默认分类；trigger 用提案语境前缀（若可锚定）
  const anchor = d.relatedProposalIds?.length
    ? `提案 ${d.relatedProposalIds[0]} 失败（rejected/regressed）后`
    : "上一周期 outcome 恶化（rejected/regressed）后";
  return {
    errorSignature: {
      trigger: `${anchor}，错误模式再现`,
      symptom: d.content,
    },
    rootCauseCategory: DEFAULT_CARD_CATEGORY,
    resolution: "对照失败诊断排查并修复根因，为相关行为补充回归测试。",
  };
}

// ---------------------------------------------------------------------------
// Default thresholds
// ---------------------------------------------------------------------------

const DEFAULT_THRESHOLDS: Record<string, number> = {
  healthScore: 0.70,
  coverageScore: 0.60,
  performanceScore: 0.65,
};

const SUGGESTED_FIXES: Record<string, Record<string, string>> = {
  healthScore: {
    critical: "Investigate and resolve critical health degradation immediately — check error logs and module status.",
    warning: "Review system health trends and consider preventive maintenance.",
    info: "Monitor health score for further degradation.",
  },
  coverageScore: {
    critical: "Add integration tests for uncovered critical paths to raise coverage above 60%.",
    warning: "Expand test coverage — focus on edge cases and error paths.",
    info: "Consider adding more unit tests for non-critical modules.",
  },
  performanceScore: {
    critical: "Profile and optimize hot paths — latency or throughput targets are being missed.",
    warning: "Review performance benchmarks and optimize slow endpoints.",
    info: "Minor performance optimizations available for exploration.",
  },
};

// ---------------------------------------------------------------------------
// Analyzer
// ---------------------------------------------------------------------------

export class Analyzer {
  private _thresholds: Record<string, number>;
  private _customRules: Array<unknown>;

  constructor(
    thresholds?: Record<string, number>,
  ) {
    this._thresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };
    this._customRules = [];
  }

  /** Register a custom analysis rule (v0.1 stub). */
  addRule(rule: unknown): void {
    this._customRules.push(rule);
  }

  /** Run analysis rules against the snapshot. */
  analyze(snapshot: HealthSnapshot): AnalysisReport {
    const findings: Finding[] = [];

    // Map snapshot fields to an iterable of (name, value) pairs.
    const metrics: Record<string, number> = {
      healthScore: snapshot.healthScore,
      coverageScore: snapshot.coverageScore,
      performanceScore: snapshot.performanceScore,
    };

    for (const [metric, value] of Object.entries(metrics)) {
      const threshold = this._thresholds[metric];
      if (threshold === undefined) continue;

      if (value < threshold) {
        const gap = (threshold - value) / threshold;
        let severity: Severity;
        if (gap > 0.5) {
          severity = "critical";
        } else if (gap > 0.25) {
          severity = "warning";
        } else {
          severity = "info";
        }

        const fixMap = SUGGESTED_FIXES[metric];
        const suggestedFix = fixMap ? (fixMap[severity] ?? "Review and address the issue.") : "Review and address the issue.";

        findings.push({
          metric,
          value,
          threshold,
          message: `${metric} = ${value.toFixed(3)} is below threshold ${threshold.toFixed(2)} (gap=${(gap * 100).toFixed(0)}%)`,
          severity,
          suggestedFix,
        });
      }
    }

    // Build summary.
    const criticalCount = findings.filter((f) => f.severity === "critical").length;
    const warningCount = findings.filter((f) => f.severity === "warning").length;
    const infoCount = findings.filter((f) => f.severity === "info").length;

    let summary: string;
    if (findings.length === 0) {
      summary = "All metrics healthy.";
    } else {
      const parts: string[] = [];
      if (criticalCount > 0) parts.push(`${criticalCount} critical`);
      if (warningCount > 0) parts.push(`${warningCount} warning`);
      if (infoCount > 0) parts.push(`${infoCount} info`);
      summary = `${findings.length} issue${findings.length !== 1 ? "s" : ""} detected: ${parts.join(", ")}.`;
    }

    return { findings, summary };
  }
}
