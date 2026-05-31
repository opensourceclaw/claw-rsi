/**
 * claw-rsi OpenClaw Plugin
 * Recursive Self-Improvement loop — observe, analyze, propose, verify.
 *
 * Uses the official OpenClaw plugin register(api) pattern for protocol compatibility.
 */

import { RSILoop } from "../../src/rsi_loop";
import type { RSIConfig } from "../../src/rsi_loop";

// ── Plugin Definition ─────────────────────────────────────────────────────────

const plugin = {
  id: "claw-rsi",
  name: "ClawRSI Recursive Self-Improvement",
  description:
    "Recursive Self-Improvement loop that observes, analyzes, proposes, and verifies improvements to the agent system",
  version: "0.1.0",

  register(api: any) {
    const config: RSIConfig = api.pluginConfig || {};

    // ── Tool: rsi_run_cycle ──────────────────────────────────────────────────

    api.registerTool(
      (_toolCtx: any) => ({
        name: "rsi_run_cycle",
        description:
          "Run one complete RSI cycle: observe health metrics, analyze for issues, generate improvement proposals, and verify them against safety gates",
        parameters: {
          type: "object",
          properties: {
            dryRun: {
              type: "boolean",
              description: "If true, proposals are computed but not applied",
            },
          },
        },
        execute: async (_callId: string, params: { dryRun?: boolean }) => {
          const loopConfig: RSIConfig = {
            ...config,
            dryRun: params.dryRun ?? config.dryRun ?? false,
          };
          const loop = new RSILoop({ config: loopConfig });
          const result = loop.runCycle();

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
                }
              : null,
          };
        },
      }),
      { names: ["rsi_run_cycle"] },
    );
  },
};

export default plugin;
