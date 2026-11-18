/**
 * Proposer — Generates improvement proposals from an AnalysisReport.
 *
 * Each proposal targets a specific domain and carries enough metadata
 * for the Verifier to validate it and for human reviewers to approve it.
 */

import crypto from "crypto";
import { AnalysisReport, Finding } from "./analyzer.js";
import type { AutonomyAnnotation } from "./diagnostics/autonomy.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Which part of the system the proposal targets. */
export type ProposalDomain = "config" | "code" | "test" | "process";

/**
 * v5.6.0 — 回归风险结构化声明（T2 必填字段，无默认——缺声明 = 提案不产出）。
 * 空 touchedBehaviors 语义为「声明无触碰」，非免检：high-risk 空声明在 Gate 4 照拒。
 */
export interface RegressionDeclaration {
  /** 触碰面：本次改动影响的模块/行为/接口 */
  touchedBehaviors: string[];
  /** 潜在回归点（改动方自述） */
  potentialRegressions: string[];
  /** 伴随回归测试（工具/断言标识，可为空数组） */
  accompaniedTests: string[];
}

/** A single improvement proposal with full audit lineage. */
export interface ImprovementProposal {
  /** Unique identifier (short hex hash). */
  id: string;
  /** Short human-readable title. */
  title: string;
  /** Target domain. */
  domain: ProposalDomain;
  /** Detailed description of the change. */
  description: string;
  /** Expected impact statement. */
  expectedImpact: string;
  /** Risk level. */
  riskLevel: "low" | "medium" | "high";
  /** Name of the metric that triggered this proposal. */
  sourceFinding: string;
  /** v5.6.0 — 回归声明（必填，TS 编译期强制所有构造点补齐） */
  regressionDeclaration: RegressionDeclaration;
  /** v5.8.0 T4 — autonomy 标注位（只建字段，不强制填充；校验 = assertAutonomyLevel）。 */
  autonomy?: AutonomyAnnotation;
  /**
   * v6.12 (SIM §4-2, additive): evolve-set task ids this proposal predicts it
   * will fix. Recorded before evaluation; promotion gates on the durable
   * prediction ledger (see `prediction_ledger.ts`).
   */
  predictedTaskIds?: string[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function shortId(): string {
  return crypto.randomBytes(6).toString("hex");
}

/**
 * v5.6.0 — ImprovementProposal 构造唯一出口（T2）。回归声明必填，无默认：
 * 类型上无法绕过——缺声明 = 不产出（计划 T2 原文语义）。
 */
export function createProposal(input: {
  title: string;
  domain: ProposalDomain;
  description: string;
  expectedImpact: string;
  riskLevel: "low" | "medium" | "high";
  sourceFinding: string;
  regressionDeclaration: RegressionDeclaration;
  predictedTaskIds?: string[];
}): ImprovementProposal {
  return { id: shortId(), ...input };
}

/**
 * 由 finding 规则式推断回归声明（v5.6.0 规则初版，无 LLM/行为级证据）：
 * - touchedBehaviors = 度量即触碰面；domain code 追加 "core-module" 占位（待行为级映射）
 * - potentialRegressions / accompaniedTests 规则无法断言 → 显式空（不为空而编造）
 */
function declarationForFinding(
  metric: string,
  domain: ProposalDomain,
): RegressionDeclaration {
  return {
    touchedBehaviors: domain === "code" ? [metric, "core-module"] : [metric],
    potentialRegressions: [],
    accompaniedTests: [],
  };
}

// ---------------------------------------------------------------------------
// Proposer
// ---------------------------------------------------------------------------

export class Proposer {
  /**
   * Generate up to *maxN* improvement proposals from the analysis report.
   *
   * Low-severity findings are skipped when the proposal quota is exhausted.
   */
  propose(report: AnalysisReport, maxN: number = 3): ImprovementProposal[] {
    const proposals: ImprovementProposal[] = [];

    for (const finding of report.findings) {
      if (finding.severity === "info" && proposals.length >= maxN) continue;
      if (proposals.length >= maxN) break;

      const proposal = this._findingToProposal(finding);
      if (proposal !== null) {
        proposals.push(proposal);
      }
    }

    return proposals;
  }

  /** Map a single Finding to a concrete ImprovementProposal. */
  private _findingToProposal(finding: Finding): ImprovementProposal | null {
    const gap =
      finding.threshold > 0
        ? (finding.threshold - finding.value) / finding.threshold
        : 0;
    const metric = finding.metric;

    switch (metric) {
      case "healthScore": {
        const riskLevel = gap > 0.5 ? "high" : gap > 0.25 ? "medium" : "low";
        return createProposal({
          title: "Improve system health score",
          domain: "code",
          description:
            `System health score is ${finding.value.toFixed(3)}, which is ` +
            `${(gap * 100).toFixed(0)}% below the ${finding.threshold.toFixed(2)} target. ` +
            "Investigate error logs, reduce exception rates, and stabilize core modules.",
          expectedImpact: `Expected improvement: +${(gap * 0.5).toFixed(0)}% to +${(gap * 0.8).toFixed(0)}%`,
          riskLevel,
          sourceFinding: metric,
          regressionDeclaration: declarationForFinding(metric, "code"),
        });
      }

      case "coverageScore": {
        const riskLevel = gap > 0.5 ? "medium" : "low";
        return createProposal({
          title: "Increase test coverage",
          domain: "test",
          description:
            `Coverage score is ${finding.value.toFixed(3)}, below the ` +
            `${finding.threshold.toFixed(2)} threshold. Add tests for uncovered ` +
            "critical paths, focusing on integration and edge-case scenarios.",
          expectedImpact: `Expected coverage improvement: +${(gap * 0.6).toFixed(0)}% to +${(gap * 0.9).toFixed(0)}%`,
          riskLevel,
          sourceFinding: metric,
          regressionDeclaration: declarationForFinding(metric, "test"),
        });
      }

      case "performanceScore": {
        const riskLevel = gap > 0.5 ? "high" : gap > 0.25 ? "medium" : "low";
        return createProposal({
          title: "Optimize runtime performance",
          domain: "config",
          description:
            `Performance score is ${finding.value.toFixed(3)}, below the ` +
            `${finding.threshold.toFixed(2)} target. Review and tune configuration ` +
            "parameters, cache settings, and concurrency limits.",
          expectedImpact: `Expected improvement: +${(gap * 0.4).toFixed(0)}% to +${(gap * 0.7).toFixed(0)}%`,
          riskLevel,
          sourceFinding: metric,
          regressionDeclaration: declarationForFinding(metric, "config"),
        });
      }

      default: {
        const riskLevel = gap > 0.5 ? "high" : "medium";
        return createProposal({
          title: `Investigate ${metric} degradation`,
          domain: "process",
          description:
            `Metric ${metric} = ${finding.value.toFixed(3)} is below the ` +
            `${finding.threshold.toFixed(2)} threshold (gap=${(gap * 100).toFixed(0)}%). ` +
            "Root cause analysis required.",
          expectedImpact: "N/A — investigation needed.",
          riskLevel,
          sourceFinding: metric,
          regressionDeclaration: declarationForFinding(metric, "process"),
        });
      }
    }
  }
}
