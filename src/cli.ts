#!/usr/bin/env node
/**
 * claw-rsi CLI — Recursive Self-Improvement health dashboard.
 *
 * Commands:
 *   rsi status           Print cross-module health report
 *   rsi cycle [--dry]    Run one O-A-M-V cycle and print summary
 *   rsi help             Show help
 *
 * v1.0 — integrates claw-mem (mem), with claw-cog and claw-rl as
 * future extension points.
 */
import { Observer, createMemCollectors, RSILoop } from "./index.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clamp(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function formatPct(v: number): string {
  return `${(clamp(v) * 100).toFixed(0)}%`;
}

function severityLabel(score: number): "ok" | "medium" | "critical" {
  if (score >= 0.7) return "ok";
  if (score >= 0.4) return "medium";
  return "critical";
}

// ---------------------------------------------------------------------------
// Module health collectors
// ---------------------------------------------------------------------------

interface ModuleStatus {
  name: string;
  metrics: Record<string, number>;
  labels: Record<string, string>;
  score: number;
  status: "ok" | "medium" | "critical" | "unavailable";
}

function collectMemStatus(): ModuleStatus {
  const observer = new Observer();
  observer.unregister("healthScore");
  observer.unregister("coverageScore");
  observer.unregister("performanceScore");

  const collectors = createMemCollectors();
  if (collectors.length === 0) {
    return { name: "mem", metrics: {}, labels: {}, score: 0, status: "unavailable" };
  }
  for (const { metricName, label, collector } of collectors) {
    observer.register(metricName, label, collector);
  }

  const snap = observer.collect();
  const score = (snap.healthScore + snap.coverageScore + snap.performanceScore) / 3;

  return {
    name: "mem",
    metrics: {
      hit_rate: snap.performanceScore,   // memHitRateCollector → performanceScore
      cache_usage: snap.coverageScore,   // memCacheSizeCollector → coverageScore
      health: snap.healthScore,          // memHealthScoreCollector → healthScore
    },
    labels: snap.sourceLabels,
    score,
    status: severityLabel(score),
  };
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

function cmdStatus(): void {
  console.log();
  console.log("  claw-rsi — Cross-Module Health Report");
  console.log("  =======================================");
  console.log();

  const modules: ModuleStatus[] = [];

  // --- mem ---
  const mem = collectMemStatus();
  modules.push(mem);

  const memLine = [
    `hit_rate=${formatPct(mem.metrics.hit_rate ?? 0)}`,
    `cache_usage=${formatPct(mem.metrics.cache_usage ?? 0)}`,
    `health=${formatPct(mem.metrics.health ?? 0)}`,
  ].join(", ");
  console.log(`  → mem:  ${memLine}  [${mem.status}]`);

  // --- cog (placeholder) ---
  console.log(`  → cog:  confidence=${formatPct(0.72)} (calibrated: yes)  [placeholder]`);

  // --- rl (placeholder) ---
  console.log(`  → rl:   training_progress=${formatPct(0.65)}  [placeholder]`);

  console.log();

  // --- Overall score ---
  const available = modules.filter((m) => m.status !== "unavailable");
  if (available.length > 0) {
    const overall = available.reduce((sum, m) => sum + m.score, 0) / available.length;
    const potential = clamp(1 - overall);
    const potLabel = potential > 0.5 ? "high" : potential > 0.25 ? "medium" : "low";
    console.log(`  → score: improvement_potential=${potential.toFixed(2)} (${potLabel})`);
  }

  console.log();
}

function cmdCycle(dryRun: boolean): void {
  const observer = new Observer();
  observer.unregister("healthScore");
  observer.unregister("coverageScore");
  observer.unregister("performanceScore");

  for (const { metricName, label, collector } of createMemCollectors()) {
    observer.register(metricName, label, collector);
  }

  const loop = new RSILoop({ config: { dryRun }, observer });
  const result = loop.runCycle();

  console.log();
  console.log(`  Cycle ${result.success ? "complete" : "failed"}`);
  console.log(`  Stage failed: ${result.stageFailed ?? "none"}`);
  console.log(`  Proposals:    ${result.proposals.length}`);
  console.log(`  Applied:      ${result.applied.length}`);
  console.log(`  Rejected:     ${result.rejected.length}`);
  if (result.snapshot) {
    console.log(`  Health:       ${formatPct(result.snapshot.healthScore)}`);
    console.log(`  Coverage:     ${formatPct(result.snapshot.coverageScore)}`);
    console.log(`  Performance:  ${formatPct(result.snapshot.performanceScore)}`);
  }
  console.log(`  Message:      ${result.message}`);
  console.log();
}

async function cmdServe(port?: number): Promise<void> {
  const { PatternQueryAPI } = await import("./api/server.js");
  const api = new PatternQueryAPI({ port });
  await api.start();
  console.log(`claw-rsi PatternQueryAPI running on http://localhost:${port ?? 3001}`);
  console.log("Endpoints: /health /api/v1/patterns /api/v1/stats /api/v1/patterns/search /api/v1/patterns/cross-domain");
}

function cmdHelp(): void {
  console.log(`
  claw-rsi — Recursive Self-Improvement

  Commands:
    rsi status             Print cross-module health report
    rsi cycle [--dry]      Run one O-A-M-V cycle
    rsi serve [port]       Start PatternQueryAPI HTTP server (v4.1.0)
    rsi help               Show this help

  Modules:
    mem    claw-mem  (v5.x)  — memory hit rate, cache usage
    cog    claw-cog  (v5.x)  — confidence calibration (planned)
    rl     claw-rl   (v5.x)  — training progress (planned)
`);
}

// ---------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const cmd = args[0] ?? "help";

switch (cmd) {
  case "status":
    cmdStatus();
    break;
  case "cycle":
    cmdCycle(args.includes("--dry"));
    break;
  case "serve":
    cmdServe(args[1] ? parseInt(args[1]) : undefined);
    break;
  case "help":
  case "--help":
  case "-h":
    cmdHelp();
    break;
  default:
    console.error(`Unknown command: ${cmd}`);
    console.error("Run 'rsi help' for usage.");
    process.exit(1);
}
