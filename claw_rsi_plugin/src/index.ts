/**
 * claw-rsi OpenClaw Plugin
 * Recursive Self-Improvement loop — observe, analyze, propose, verify.
 *
 * Uses the modern definePluginEntry interface (openclaw/plugin-sdk/plugin-entry).
 */

import { Type } from "@sinclair/typebox";
import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import {
  RSILoop,
  Observer,
  createMemCollectors,
  createCogCollectors,
  createRlCollectors,
  ImprovementScorer,
  FailureAggregator,
  ProposalGenerator,
  ProposalValidator,
  AutoRollback,
  AuditLineage,
} from "../../dist_ts/src";
import type { RSIConfig } from "../../dist_ts/src/rsi_loop";

// NeoclawBridge — implementation removed in v4.1.0 (index re-export dropped in
// v5.5.5 decl cleanup); dynamic import + graceful degradation (mirrors the pi
// adapter entry). Path via variable so type-checkers never resolve the absent
// module.
const BRIDGE_MODULE = "../../dist_ts/src/cortex/neoclaw_bridge";
let bridgeClass: any = null;
let bridgeTried = false;
async function loadNeoclawBridge(): Promise<any> {
  if (!bridgeTried) {
    bridgeTried = true;
    try {
      const m: any = await import(BRIDGE_MODULE);
      bridgeClass = m.NeoclawBridge ?? null;
    } catch {
      // module absent — degraded
    }
  }
  return bridgeClass;
}

// ── Plugin Definition ─────────────────────────────────────────────────────────

/**
 * Helper: create an Observer wired with all available module collectors.
 */
function createCrossModuleObserver(): Observer {
  const observer = new Observer();
  observer.unregister("healthScore");
  observer.unregister("coverageScore");
  observer.unregister("performanceScore");

  // mem collectors
  for (const { metricName, label, collector } of createMemCollectors()) {
    observer.register(metricName, label, collector);
  }

  // cog collectors (graceful fallback if claw-cog unavailable)
  for (const { metricName, label, collector } of createCogCollectors()) {
    observer.register(metricName, label, collector);
  }

  // rl collectors (graceful fallback if claw-rl unavailable)
  for (const { metricName, label, collector } of createRlCollectors()) {
    observer.register(metricName, label, collector);
  }

  return observer;
}

export default definePluginEntry({
  id: "claw-rsi",
  name: "ClawRSI Recursive Self-Improvement",
  description:
    "Recursive Self-Improvement loop with v2.0 auto-fix engine — observes, analyzes, proposes, verifies, and evolves improvements to the agent system.",

  register(api) {
    const config: RSIConfig = api.pluginConfig || {};

    // ── Neoclaw signal helper ────────────────────────────────────────────────

    async function pullNeoclawSignals(): Promise<Record<string, unknown> | null> {
      try {
        const Bridge = await loadNeoclawBridge();
        if (!Bridge) return null;
        const bridge = new Bridge();
        if (!bridge.isAvailable) return null;
        const signals = bridge.pullFailureSignals();
        if (signals.length === 0) return null;
        const agg = new FailureAggregator();
        const report = agg.aggregateTyped(signals);
        return {
          signalCount: signals.length,
          report: {
            totalTypes: report.totalTypes,
            totalOccurrences: report.totalOccurrences,
            trendingUp: report.trendingUp,
            topIssues: report.topIssues,
          },
        };
      } catch {
        return null; // silent degradation
      }
    }

    // ── Tool: rsi_run_cycle ──────────────────────────────────────────────────

    api.registerTool({
      name: "rsi_run_cycle",
      description:
        "Run one complete RSI cycle: observe cross-module health metrics (mem/cog/rl), analyze for issues, generate improvement proposals, verify against safety gates, and run the v2.0 auto-fix engine to evolve and validate proposals",
      parameters: Type.Object({
        dryRun: Type.Optional(
          Type.Boolean({ description: "If true, proposals are computed but not applied" }),
        ),
      }),
      async execute(_callId: string, params: { dryRun?: boolean }) {
          const loopConfig: RSIConfig = {
            ...config,
            dryRun: params.dryRun ?? config.dryRun ?? false,
          };

          const observer = createCrossModuleObserver();
          const evoGenerator = new ProposalGenerator();
          const evoValidator = new ProposalValidator();
          const evoRollback = new AutoRollback();
          const evoAudit = new AuditLineage();
          const loop = new RSILoop({
            config: loopConfig,
            observer,
            proposalGenerator: evoGenerator,
            proposalValidator: evoValidator,
            autoRollback: evoRollback,
            auditLineage: evoAudit,
          });
          const result = loop.runCycle();

          // Compute improvement scores from snapshot (v1.0)
          let improvementScores: Record<string, unknown> | null = null;
          if (result.snapshot) {
            const scorer = new ImprovementScorer();
            const { sourceLabels } = result.snapshot;
            const metricsByModule: Record<string, Record<string, number>> = {};
            for (const [key, label] of Object.entries(sourceLabels)) {
              if (label && label !== "system") {
                if (!metricsByModule[label]) metricsByModule[label] = {};
                const snap = result.snapshot as unknown as Record<string, number>;
                const val = snap[key] ?? 0;
                metricsByModule[label][key] = val;
              }
            }
            const moduleMetrics = Object.entries(metricsByModule).map(
              ([module, metrics]) => ({ module, metrics }),
            );
            if (moduleMetrics.length > 0) {
              const improvementReport = scorer.score(moduleMetrics);
              improvementScores = {
                overallPotential: improvementReport.overallPotential,
                recommendations: improvementReport.recommendations,
                modules: improvementReport.modules.map((m) => ({
                  module: m.module,
                  potential: m.improvementPotential,
                  trend: m.trend,
                  priority: m.priority,
                })),
              };
            }
          }

          // v1.1 — auto-pull neoclaw failure signals (non-blocking, silent degradation)
          const neoclawSignals = await pullNeoclawSignals();

          return {
            success: result.success,
            message: result.message,
            stageFailed: result.stageFailed,
            proposalCount: result.proposals.length,
            appliedCount: result.applied.length,
            rejectedCount: result.rejected.length,
            proposals: result.proposals.map((p: { id: string; title: string; domain: string; riskLevel: string }) => ({
              id: p.id,
              title: p.title,
              domain: p.domain,
              riskLevel: p.riskLevel,
            })),
            analysis: result.analysis
              ? {
                  summary: result.analysis.summary,
                  findingsCount: result.analysis.findings.length,
                }
              : null,
            snapshot: result.snapshot
              ? {
                  healthScore: result.snapshot.healthScore,
                  coverageScore: result.snapshot.coverageScore,
                  performanceScore: result.snapshot.performanceScore,
                  sourceLabels: result.snapshot.sourceLabels,
                }
              : null,
            improvementScores,

            // v2.0 — evolution summary
            evolution: result.evolve
              ? {
                  proposalCount: result.evolve.proposals.length,
                  validatedCount: result.evolve.validated.length,
                  rejectedCount: result.evolve.rejected.length,
                  rollbackCount: result.evolve.rollbacks.filter((r) => r.regressed).length,
                  proposals: result.evolve.proposals.map((p) => ({
                    id: p.id,
                    title: p.title,
                    targetModule: p.targetModule,
                    action: p.action,
                    risk: p.risk,
                  })),
                  audit: result.evolve.auditLog.map((e) => ({
                    proposalId: e.proposalId,
                    finalStatus: e.finalStatus,
                  })),
                }
              : null,

            neoclawSignals,
          };
        },
      });

    // ── Tool: rsi_status ──────────────────────────────────────────────────

    api.registerTool({
      name: "rsi_status",
      description:
        "Print cross-module health report (mem/cog/rl) with improvement scores — analogous to 'rsi status' CLI",
      parameters: Type.Object({}),
      async execute() {
          const observer = createCrossModuleObserver();
          const snapshot = observer.collect();

          const scorer = new ImprovementScorer();
          // Group metrics by source label
          const metricsByModule: Record<string, Record<string, number>> = {};
          for (const [key, label] of Object.entries(snapshot.sourceLabels)) {
            if (label && label !== "system") {
              if (!metricsByModule[label]) metricsByModule[label] = {};
              const snap = snapshot as unknown as Record<string, number>;
              const val = snap[key] ?? 0;
              metricsByModule[label][key] = val;
            }
          }
          const moduleMetrics = Object.entries(metricsByModule).map(
            ([module, metrics]) => ({ module, metrics }),
          );
          const report = moduleMetrics.length > 0 ? scorer.score(moduleMetrics) : null;

          return {
            snapshot: {
              healthScore: snapshot.healthScore,
              coverageScore: snapshot.coverageScore,
              performanceScore: snapshot.performanceScore,
              sourceLabels: snapshot.sourceLabels,
            },
            improvement: report
              ? {
                  overallPotential: report.overallPotential,
                  modules: report.modules.map((m) => ({
                    name: m.module,
                    potential: m.improvementPotential,
                    trend: m.trend,
                    priority: m.priority,
                  })),
                  recommendations: report.recommendations,
                }
              : null,
          };
        },
      });

    // ── Tool: rsi_pull_signals (v1.1) ─────────────────────────────────────────

    api.registerTool({
      name: "rsi_pull_signals",
      description:
        "Pull typed failure signals from neoclaw and return an aggregated report. Gracefully degrades if neoclaw is unavailable.",
      parameters: Type.Object({}),
      async execute() {
          const Bridge = await loadNeoclawBridge();
          if (!Bridge) {
            return {
              available: false,
              signals: [],
              message: "neoclaw is not available — bridge degraded",
            };
          }
          const bridge = new Bridge();
          if (!bridge.isAvailable) {
            return {
              available: false,
              signals: [],
              message: "neoclaw is not available — bridge degraded",
            };
          }

          const signals = bridge.pullFailureSignals();
          const stats = bridge.getStatistics();

          let aggregateReport: Record<string, unknown> | null = null;
          if (signals.length > 0) {
            const agg = new FailureAggregator();
            const report = agg.aggregateTyped(signals);
            aggregateReport = {
              totalTypes: report.totalTypes,
              totalOccurrences: report.totalOccurrences,
              trendingUp: report.trendingUp,
              topIssues: report.topIssues,
              failures: report.failures.map((f) => ({
                type: f.type,
                count: f.totalCount,
                trend: f.trend,
                severity: f.maxSeverity,
                rank: f.rank,
              })),
            };
          }

          return {
            available: true,
            signalCount: signals.length,
            signals: signals.map((s) => ({
              type: s.type,
              severity: s.severity,
              agentId: s.agentId,
              timestamp: s.timestamp,
            })),
            aggregateReport,
            statistics: stats,
          };
        },
      });
  },
});
