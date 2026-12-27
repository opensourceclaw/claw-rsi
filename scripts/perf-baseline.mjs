#!/usr/bin/env node
/**
 * claw-rsi — Performance Baseline
 *
 * Paths:
 *   1. Plugin cold load  — require(compiled openclaw_plugin/index.js) + register (10 subprocess samples)
 *   2. Tool calls        — rsi_status (200) + rsi_run_cycle dryRun (20 in-process samples)
 *   3. v6 anchors (rc.3) — policy four-piece eval (50) + cycle-evidence build/write (50 each)
 *
 * Usage: node scripts/perf-baseline.mjs   (requires `npm run build` for the v6 anchors)
 * No new npm dependencies (node:child_process / node:perf_hooks / tsc from devDeps).
 */

import { execFileSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PLUGIN_TS = path.join(ROOT, "openclaw_plugin", "index.ts");

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  return {
    n: samples.length,
    meanMs: Number(mean.toFixed(3)),
    p95Ms: Number(q(0.95).toFixed(3)),
    p99Ms: Number(q(0.99).toFixed(3)),
    minMs: Number(sorted[0].toFixed(3)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(3)),
  };
}

function runNode(code, cwd = ROOT) {
  return execFileSync(process.execPath, ["-e", `(async () => {\n${code}\n})().catch((e) => { console.error(e); process.exit(1); });`], {
    cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

// Plugin entry resolution (rc.3): the 2026-08 harness face measured the
// pre-v6 plugin via the retired `dist_ts` runtime layout, which the v6 build
// layout change removed (build output is `dist/`). So the legacy anchors are
// unmeasurable here — sections 1/2 skip with a notice and the baseline doc
// records the comparison gap honestly (design §4 "或如实标注"). Since the
// 2026-12-27 `claw_rsi_plugin/` → `openclaw_plugin/` rename the path name is
// the v6 plugin dir again, so the guard keys on `dist_ts` (not on the dir):
// without it the legacy anchor is still unmeasurable.
function resolvePluginEntry() {
  if (!fs.existsSync(path.join(ROOT, "dist_ts"))) return null;
  const legacy = path.join(ROOT, "openclaw_plugin", "index.ts");
  if (fs.existsSync(legacy)) return compilePlugin();
  return null;
}

// Compile openclaw_plugin/index.ts (gitignored, not in tsconfig include).
// outDir stays inside the repo root because openclaw_plugin/src imports
// "../../dist_ts/src" (build output) — a tmp outDir would break that path.
// tsc follows imports, pulling openclaw_plugin/src into the same outDir.
const OUT = path.join(ROOT, ".perf-tmp");
function compilePlugin() {
  fs.rmSync(OUT, { recursive: true, force: true });
  execFileSync("npx", ["tsc", PLUGIN_TS, "--outDir", OUT, "--module", "commonjs",
    "--target", "es2022", "--moduleResolution", "node", "--esModuleInterop",
    "--skipLibCheck", "--strict", "false"], { cwd: ROOT, stdio: "ignore" });
  // repo package.json is "type": "module", so CJS require() of anything
  // under ROOT (incl. via symlink) gets treated as ESM and fails. Copy
  // dist_ts/ into the outDir, which has its own "type": "commonjs" override.
  fs.writeFileSync(path.join(OUT, "package.json"), JSON.stringify({ type: "commonjs" }));
  fs.cpSync(path.join(ROOT, "dist_ts"), path.join(OUT, "dist_ts"), { recursive: true });
  const entry = path.join(OUT, "openclaw_plugin", "index.js");
  if (!fs.existsSync(entry)) throw new Error(`compiled plugin entry missing: ${entry}`);
  return entry;
}

function measureColdLoad(entry, n = 10) {
  const code = `
    const t0 = performance.now();
    const mod = require(${JSON.stringify(entry)});
    const plugin = mod.default;
    if (!plugin) { console.error("no plugin export found"); process.exit(1); }
    plugin.register({
      pluginConfig: {},
      logger: { info: () => {}, warn: () => {}, error: () => {} },
      registerTool: () => {},
    });
    console.log(Number((performance.now() - t0).toFixed(3)));
  `;
  const samples = [];
  for (let i = 0; i < n; i++) samples.push(Number(runNode(code)));
  return samples;
}

function measureTools(entry) {
  const code = `
    const mod = require(${JSON.stringify(entry)});
    const plugin = mod.default;
    const tools = {};
    plugin.register({
      pluginConfig: {},
      logger: { info: () => {}, warn: () => {}, error: () => {} },
      registerTool: (factory, opts) => {
        const t = typeof factory === "function" ? factory({}) : factory;
        for (const n of (opts?.names ?? [t.name])) tools[n] = t;
      },
    });

    // warmup
    for (let i = 0; i < 20; i++) await tools.rsi_status.execute("id", {});

    let samples = [];
    for (let i = 0; i < 200; i++) {
      const t0 = performance.now();
      await tools.rsi_status.execute("id", {});
      samples.push(performance.now() - t0);
    }
    const sort1 = [...samples].sort((a, b) => a - b);
    const mean1 = samples.reduce((a, b) => a + b, 0) / samples.length;
    const q1 = (p) => sort1[Math.min(sort1.length - 1, Math.ceil(p * sort1.length) - 1)];
    console.log("PERF_RESULT:" + JSON.stringify({ n: 200, meanMs: Number(mean1.toFixed(4)), p95Ms: Number(q1(0.95).toFixed(4)), p99Ms: Number(q1(0.99).toFixed(4)) }));

    samples = [];
    for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      await tools.rsi_run_cycle.execute("id", { dryRun: true });
      samples.push(performance.now() - t0);
    }
    const sort2 = [...samples].sort((a, b) => a - b);
    const mean2 = samples.reduce((a, b) => a + b, 0) / samples.length;
    const q2 = (p) => sort2[Math.min(sort2.length - 1, Math.ceil(p * sort2.length) - 1)];
    console.log("PERF_RESULT:" + JSON.stringify({ n: 20, meanMs: Number(mean2.toFixed(4)), p95Ms: Number(q2(0.95).toFixed(4)), p99Ms: Number(q2(0.99).toFixed(4)) }));
  `;
  const [status, cycle] = runNode(code).split("\n").filter((l) => l.startsWith("PERF_RESULT:")).map((l) => JSON.parse(l.slice(12)));
  return { rsi_status: status, rsi_run_cycle: cycle };
}

const distUrl = (rel) => pathToFileURL(path.join(ROOT, "dist", rel)).href;

/** v6 anchor 1 — policy four-piece evaluation (rc.1 surface). */
async function measurePolicyEval(n = 50) {
  const [{ evaluatePolicyChange, reportHashOf }, { evaluateReplay }, { initialPolicy, policyIdOf }] = await Promise.all([
    import(distUrl("policy/policy-gate.js")),
    import(distUrl("replay/evaluator.js")),
    import(distUrl("policy/policy-registry.js")),
  ]);
  const zero = initialPolicy(1000);
  const choices = zero.choices.map((c) => (c.decisionPoint === "proposal-selection" ? { ...c, maxPerCycle: 10 } : c));
  const candidateId = policyIdOf(choices);
  const candidates = [
    { candidateId: zero.id, strategies: zero.choices },
    { candidateId, strategies: choices },
  ];
  const rec = (id, effect, recordedAt) => ({
    proposalId: id, title: `P ${id}`, targetModule: "mem", action: "tune", risk: "low", finalStatus: "applied",
    effect: { proposalId: id, beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 1, effect, delta: {} },
    addedToQueueAt: 1, appliedAt: 1, verifiedAt: null, recordedAt,
  });
  const records = [rec("a", "improved", 1), rec("b", "neutral", 2), rec("c", "neutral", 3)];
  const report = evaluateReplay({ records, candidates, currentCandidateId: zero.id });
  const candidate = {
    id: candidateId, choices, parentId: zero.id, derivedFrom: "replay-selection", createdAt: 2000,
    status: "proposed", gate: null, evidence: { reportHash: reportHashOf(report) }, baseline: { v: 0.3 },
  };
  const input = { candidate, currentPolicyId: zero.id, versions: [zero, candidate], report, candidates, records, baseline: { v: 0.3 } };
  for (let i = 0; i < 5; i++) evaluatePolicyChange(input);
  const samples = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    evaluatePolicyChange(input);
    samples.push(performance.now() - t0);
  }
  return stats(samples);
}

/** v6 anchor 2 — cycle-evidence assembly + write (rc.2 surface). */
async function measureCycleEvidence(n = 50) {
  const { buildCycleRecord, exportCycleEvidence } = await import(distUrl("interop/cycle-evidence.js"));
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-perf-"));
  try {
    const cycle = {
      success: true, stageFailed: null, snapshot: null, analysis: null,
      proposals: [{
        id: "p1", title: "t", domain: "process", description: "d", expectedImpact: "i", riskLevel: "low",
        sourceFinding: "coverageScore", regressionDeclaration: { touchedBehaviors: [], potentialRegressions: [], accompaniedTests: [] },
      }],
      applied: [], rejected: [], evolve: null, message: "perf",
    };
    const window = { from: 0, to: 1758326400000 };
    for (let i = 0; i < 5; i++) buildCycleRecord({ workspace: ws, cycle, stamp: `warm${i}`, window });
    const build = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      buildCycleRecord({ workspace: ws, cycle, stamp: `b${i}`, window });
      build.push(performance.now() - t0);
    }
    const write = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      await exportCycleEvidence({ workspace: ws, cycle, stamp: `w${i}`, now: () => 1758326400000, window });
      write.push(performance.now() - t0);
    }
    return { buildCycleRecord: stats(build), exportCycleEvidence: stats(write) };
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
}

async function main() {
  console.log("=== claw-rsi Performance Baseline ===\n");
  console.log(`Environment: ${process.platform} / Node ${process.version}`);
  if (!fs.existsSync(path.join(ROOT, "dist", "index.js"))) {
    console.error("dist/ missing — run `npm run build` first (required for the v6 anchors)");
    process.exit(1);
  }
  const entry = resolvePluginEntry();
  let load = null;
  let tools = null;
  if (entry === null) {
    console.log("[1/3] Plugin cold load — SKIPPED (legacy dist_ts layout retired in v6)");
    console.log("[2/3] Tool calls — SKIPPED (same reason)");
  } else {
    console.log(`[1/3] Plugin cold load (10 subprocess samples) — entry: ${path.relative(ROOT, entry)} ...`);
    load = stats(measureColdLoad(entry));
    console.log(`      mean=${load.meanMs}ms p95=${load.p95Ms}ms p99=${load.p99Ms}ms`);
    console.log("[2/3] Tool calls (in-process samples) ...");
    tools = measureTools(entry);
    for (const [k, v] of Object.entries(tools)) console.log(`      ${k}: mean=${v.meanMs}ms p95=${v.p95Ms}ms p99=${v.p99Ms}ms`);
  }
  console.log("[3/3] v6 anchors (policy eval + cycle-evidence) ...");
  const policyEval = await measurePolicyEval();
  const cycleEvidence = await measureCycleEvidence();
  console.log(`      policyFourPieceEval: mean=${policyEval.meanMs}ms p95=${policyEval.p95Ms}ms`);
  console.log(`      cycleEvidence.buildCycleRecord: mean=${cycleEvidence.buildCycleRecord.meanMs}ms p95=${cycleEvidence.buildCycleRecord.p95Ms}ms`);
  console.log(`      cycleEvidence.exportCycleEvidence: mean=${cycleEvidence.exportCycleEvidence.meanMs}ms p95=${cycleEvidence.exportCycleEvidence.p95Ms}ms`);

  const result = {
    generatedAt: new Date().toISOString(),
    environment: { platform: process.platform, arch: process.arch, node: process.version, cpus: os.cpus().length },
    paths: { pluginColdLoad: load, tools, v6Anchors: { policyFourPieceEval: policyEval, cycleEvidence } },
  };
  fs.rmSync(OUT, { recursive: true, force: true });
  console.log("\n=== JSON ===\n" + JSON.stringify(result, null, 2));
  return result;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
