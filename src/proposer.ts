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

/**
 * v6.12 M1 (additive) — one mutually exclusive approach within a proposal.
 * `spec` is a mechanical diff-or-spec string for this version: no real patch
 * is produced (spec text only, never an LLM call).
 */
export interface ProposalVariant {
  /** Unique id within the proposal (shortId-derived). */
  id: string;
  /** Mutually exclusive approach key; uniqueness inside a proposal = M1's mechanical disjointness. */
  approach: string;
  /** Why this approach fits the triggering finding. */
  rationale: string;
  /** Mechanical diff-or-spec string derived from the finding. */
  spec: string;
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
  /**
   * v6.12 M1 (additive) — mutually exclusive variant set. Empty or absent for
   * single-approach findings (see `singleApproach`); when present must hold
   * >= 2 variants with distinct `approach` values.
   */
  variants?: ProposalVariant[];
  /**
   * v6.12 M1 (additive) — explicit declaration for findings that genuinely
   * have only one viable path (never fabricate a second variant). Mutually
   * exclusive with a non-empty `variants` set.
   */
  singleApproach?: { rationale: string };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function shortId(): string {
  return crypto.randomBytes(6).toString("hex");
}

/**
 * v6.12 M1 — mechanical disjointness check: `approach` values must be unique
 * within one proposal. Fabricated duplicates violate the mutually-exclusive
 * contract and are rejected, never de-duplicated silently.
 */
export function assertVariantDisjointness(proposal: ImprovementProposal): void {
  const seen = new Set<string>();
  for (const variant of proposal.variants ?? []) {
    if (seen.has(variant.approach)) {
      throw new Error(
        `proposal ${proposal.id}: duplicate variant approach "${variant.approach}" (variants must be mutually exclusive)`,
      );
    }
    seen.add(variant.approach);
  }
}

/**
 * v6.12 M1 — exactly one of: `variants` with >= 2 disjoint approaches, or a
 * `singleApproach` declaration with a non-empty rationale. Both at once is
 * illegal; neither is illegal for M1-declared proposals (legacy construction
 * points predating M1 remain valid — see `createProposal` guard).
 */
export function assertVariantOrSingleApproach(proposal: ImprovementProposal): void {
  const variants = proposal.variants ?? [];
  const hasVariants = variants.length > 0;
  const hasSingle = proposal.singleApproach !== undefined;
  if (hasVariants && hasSingle) {
    throw new Error(
      `proposal ${proposal.id}: must declare either variants or singleApproach, not both`,
    );
  }
  if (!hasVariants && !hasSingle) {
    throw new Error(
      `proposal ${proposal.id}: must declare variants (>= 2) or singleApproach`,
    );
  }
  if (hasVariants && variants.length < 2) {
    throw new Error(
      `proposal ${proposal.id}: variants must contain at least 2 mutually exclusive approaches (got ${variants.length})`,
    );
  }
  if (hasSingle && (proposal.singleApproach?.rationale ?? "").trim().length === 0) {
    throw new Error(`proposal ${proposal.id}: singleApproach requires a non-empty rationale`);
  }
}

/**
 * v5.6.0 — ImprovementProposal 构造唯一出口（T2）。回归声明必填，无默认：
 * 类型上无法绕过——缺声明 = 不产出（计划 T2 原文语义）。
 *
 * v6.12 M1: when variants/singleApproach are supplied they are validated at
 * construction (the single exit cannot be bypassed). Omission keeps legacy
 * construction points compiling and running — M1 does not retro-break them.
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
  variants?: ProposalVariant[];
  singleApproach?: { rationale: string };
}): ImprovementProposal {
  const proposal: ImprovementProposal = { id: shortId(), ...input };
  if (input.variants !== undefined || input.singleApproach !== undefined) {
    assertVariantDisjointness(proposal);
    assertVariantOrSingleApproach(proposal);
  }
  return proposal;
}

/** v6.12 M1 — mechanical diff-or-spec text: metric/threshold/gap + approach. */
function variantSpec(finding: Finding, approach: string): string {
  const gap =
    finding.threshold > 0 ? (finding.threshold - finding.value) / finding.threshold : 0;
  return (
    `${finding.metric}: value=${finding.value.toFixed(3)} ` +
    `target=${finding.threshold.toFixed(2)} gap=${(gap * 100).toFixed(0)}% ` +
    `approach=${approach}`
  );
}

/** v6.12 M1 — build the variant set with proposal-unique ids. */
function buildVariants(
  finding: Finding,
  approaches: ReadonlyArray<{ approach: string; rationale: string }>,
): ProposalVariant[] {
  const ids = new Set<string>();
  while (ids.size < approaches.length) ids.add(shortId());
  const queue = [...ids];
  return approaches.map((entry, i) => ({
    id: queue[i],
    approach: entry.approach,
    rationale: entry.rationale,
    spec: variantSpec(finding, entry.approach),
  }));
}

/**
 * v6.12 M1 — mutually exclusive approaches per known metric. Each pair is a
 * genuinely different remedy for the same finding, not a rephrasing. Unknown
 * metrics have no defensible pair → singleApproach (see the default branch).
 */
const VARIANT_APPROACHES: Record<
  string,
  ReadonlyArray<{ approach: string; rationale: string }>
> = {
  healthScore: [
    {
      approach: "stabilize-core",
      rationale: "Health regressions concentrate in core modules; stabilizing them recovers the largest share of the score.",
    },
    {
      approach: "reduce-exception-rate",
      rationale: "Exception volume dominates the health input; cutting it lifts the score without structural rewrites.",
    },
  ],
  coverageScore: [
    {
      approach: "integration-tests",
      rationale: "The uncovered critical paths are dominated by integration seams between modules.",
    },
    {
      approach: "edge-case-tests",
      rationale: "Threshold gaps often hide in untested edge branches around existing happy paths.",
    },
  ],
  performanceScore: [
    {
      approach: "hot-path-opt",
      rationale: "CPU-bound hot paths respond to targeted algorithmic and allocation optimization.",
    },
    {
      approach: "io-batching",
      rationale: "I/O stalls amortize through batching, caching, and concurrency-limit tuning.",
    },
  ],
};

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
          variants: buildVariants(finding, VARIANT_APPROACHES[metric]),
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
          variants: buildVariants(finding, VARIANT_APPROACHES[metric]),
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
          variants: buildVariants(finding, VARIANT_APPROACHES[metric]),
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
          // M1 判据：未知 metric 只有「根因调查」一条可辩护路径 —— 造第二个
          // 变体就是伪变体，故显式 singleApproach 留痕（Edith 抽查点）。
          singleApproach: {
            rationale:
              "Unknown metric: only a root-cause investigation is defensible for this finding; " +
              "any second remedy would be a fabricated variant.",
          },
        });
      }
    }
  }
}
