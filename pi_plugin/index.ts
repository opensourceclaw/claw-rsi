/**
 * claw-rsi v5.5.0 — pi agent Runtime Plugin Entry
 *
 * Wraps the 2 RSI tools as pi agent AgentTool definitions.
 * Executes via direct function calls from src/ (TypeScript source),
 * the same business path the OpenClaw plugin uses.
 *
 * Modules are imported individually (not via ../src); the historical blocker
 * (a source-less bridge re-export, removed in v5.5.5) is resolved, and the
 * individual imports are retained as this adapter's stable surface.
 */

import type { AgentTool, AgentToolResult } from "@earendil-works/pi-agent-core";
import { Type } from "@sinclair/typebox";
import { RSILoop } from "../src/rsi_loop";
import { Observer } from "../src/observer";
import { createMemCollectors } from "../src/mem_collectors";
import { createCogCollectors } from "../src/cog_collectors";
import { createRlCollectors } from "../src/rl_collectors";
import { ProposalGenerator } from "../src/evolution/proposal_generator";
import { ProposalValidator } from "../src/evolution/proposal_validator";
import { AutoRollback } from "../src/evolution/auto_rollback";
import { AuditLineage } from "../src/evolution/audit_lineage";

// ── Observer factory ─────────────────────────────────────────────────────
function createCrossModuleObserver(): Observer {
  const observer = new Observer();
  observer.unregister("healthScore");
  observer.unregister("coverageScore");
  observer.unregister("performanceScore");

  for (const { metricName, label, collector } of createMemCollectors()) {
    observer.register(metricName, label, collector);
  }
  for (const { metricName, label, collector } of createCogCollectors()) {
    observer.register(metricName, label, collector);
  }
  for (const { metricName, label, collector } of createRlCollectors()) {
    observer.register(metricName, label, collector);
  }

  return observer;
}

// ── Run helper ───────────────────────────────────────────────────────────
async function run<T>(fn: () => T): Promise<AgentToolResult<T>> {
  try {
    const result = fn();
    return {
      content: [{ type: "text", text: JSON.stringify(result ?? {}) }],
      details: (result ?? {}) as T,
    };
  } catch (e) {
    const error = { error: String(e) };
    return {
      content: [{ type: "text", text: JSON.stringify(error) }],
      details: error as unknown as T,
    };
  }
}

// ── Tool definitions ─────────────────────────────────────────────────────

export const rsiTools: AgentTool[] = [
  {
    name: "rsi_run_cycle",
    label: "RSI Run Cycle",
    description:
      "Run one complete RSI cycle: observe cross-module health metrics (mem/cog/rl), analyze for issues, generate improvement proposals, verify against safety gates, and run the auto-fix engine to evolve and validate proposals",
    parameters: Type.Object({
      dryRun: Type.Optional(
        Type.Boolean({ description: "If true, proposals are computed but not applied" }),
      ),
      includeProposals: Type.Optional(
        Type.Boolean({ description: "If true, include the full proposals array in the result" }),
      ),
    }),
    execute: async (id, params) =>
      run(() => {
        const p = params as { dryRun?: boolean; includeProposals?: boolean };
        const observer = createCrossModuleObserver();
        const loop = new RSILoop({
          config: { dryRun: p.dryRun ?? false },
          observer,
          proposalGenerator: new ProposalGenerator(),
          proposalValidator: new ProposalValidator(),
          autoRollback: new AutoRollback(),
          auditLineage: new AuditLineage(),
        });
        const result = loop.runCycle();
        return {
          success: result.success,
          message: result.message,
          proposalCount: result.proposals.length,
          appliedCount: result.applied.length,
          rejectedCount: result.rejected.length,
          snapshot: result.snapshot
            ? {
                healthScore: result.snapshot.healthScore,
                coverageScore: result.snapshot.coverageScore,
                performanceScore: result.snapshot.performanceScore,
              }
            : null,
          proposals: p.includeProposals ? result.proposals : undefined,
        };
      }),
  },
  {
    name: "rsi_status",
    label: "RSI Status",
    description: "Print cross-module health report (mem/cog/rl) — analogous to 'rsi status' CLI",
    parameters: Type.Object({}),
    execute: async (id) =>
      run(() => {
        const observer = createCrossModuleObserver();
        const snapshot = observer.collect();
        return {
          healthScore: snapshot.healthScore,
          coverageScore: snapshot.coverageScore,
          performanceScore: snapshot.performanceScore,
          sourceLabels: snapshot.sourceLabels,
        };
      }),
  },
];

export default rsiTools;
