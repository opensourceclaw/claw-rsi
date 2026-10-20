#!/usr/bin/env node
/**
 * claw-rsi — devclaw behavior-vector drift monitor (alert-only).
 *
 * Reads the JSONL sink written by devclaw's pipeline-finalize hook, compares
 * the trailing N runs against the earlier runs, and appends structured alerts.
 * Nothing here blocks a pipeline.
 *
 * Usage:
 *   npm run build
 *   node scripts/drift-monitor.mjs [options]
 *
 * Options:
 *   --sink <file>          vector JSONL (default ./.devclaw/rsi-behavior-vectors.jsonl)
 *   --observed <n>         trailing vectors treated as observed (default 1)
 *   --min-samples <n>      baseline minimum samples (default 3)
 *   --out <file>           alert JSONL (default <sink dir>/rsi-drift-alerts.jsonl)
 *   --no-write             compute only, never append alerts
 *   --snapshot             baseline snapshot only (all vectors as baseline)
 *   --snapshot-file <file> also append the snapshot as one JSONL line
 *   --json                 print the full report / snapshot JSON
 *
 * Exit: 0 = ready · 2 = insufficient-data · 3 = usage/IO error.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve(new URL("..", import.meta.url).pathname, "dist", "index.js");

function parseArgs(argv) {
  const opts = { observed: 1, minSamples: undefined, write: true, snapshot: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--sink") opts.sink = argv[++i];
    else if (arg === "--observed") opts.observed = Number(argv[++i]);
    else if (arg === "--min-samples") opts.minSamples = Number(argv[++i]);
    else if (arg === "--out") opts.out = argv[++i];
    else if (arg === "--no-write") opts.write = false;
    else if (arg === "--snapshot") opts.snapshot = true;
    else if (arg === "--snapshot-file") opts.snapshotFile = argv[++i];
    else if (arg === "--json") opts.json = true;
    else if (arg === "--help" || arg === "-h") opts.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

async function loadApi() {
  if (!fs.existsSync(DIST)) {
    throw new Error(`build output missing: ${DIST} — run \`npm run build\` first`);
  }
  return import(pathToFileURL(DIST).href);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(String(err.message ?? err));
    return 3;
  }
  if (opts.help) {
    console.log(
      "usage: node scripts/drift-monitor.mjs [--sink <file>] [--observed <n>] [--min-samples <n>] [--out <file>] [--no-write] [--snapshot] [--snapshot-file <file>] [--json]",
    );
    return 0;
  }
  const sink = path.resolve(opts.sink ?? path.join(process.cwd(), ".devclaw", "rsi-behavior-vectors.jsonl"));
  const out = path.resolve(opts.out ?? path.join(path.dirname(sink), "rsi-drift-alerts.jsonl"));

  let api;
  try {
    api = await loadApi();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 3;
  }
  const { loadBehaviorVectors, buildBehaviorBaseline, monitorBehaviorVectors, appendAlerts } = api;
  const vectors = loadBehaviorVectors(sink);

  if (opts.snapshot) {
    const baseline = buildBehaviorBaseline(vectors, {
      ...(Number.isFinite(opts.minSamples) ? { minSamples: opts.minSamples } : {}),
    });
    const snapshot = {
      at: new Date().toISOString(),
      sink,
      vectors: vectors.length,
      baseline,
    };
    if (opts.snapshotFile) {
      const file = path.resolve(opts.snapshotFile);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, `${JSON.stringify(snapshot)}\n`, "utf-8");
    }
    if (opts.json || !opts.snapshotFile) console.log(JSON.stringify(snapshot, null, 2));
    else console.log(`snapshot appended: ${path.resolve(opts.snapshotFile)} (samples=${vectors.length})`);
    return baseline.status === "ready" ? 0 : 2;
  }

  const observedCount =
    Number.isInteger(opts.observed) && opts.observed > 0 ? opts.observed : 1;
  const splitAt = Math.max(0, vectors.length - observedCount);
  const baselineVectors = vectors.slice(0, splitAt);
  const observedVectors = vectors.slice(splitAt);
  const report = monitorBehaviorVectors(baselineVectors, observedVectors, {
    ...(Number.isFinite(opts.minSamples) ? { minSamples: opts.minSamples } : {}),
  });

  const written =
    opts.write && report.alerts.length > 0
      ? appendAlerts(report.alerts, out)
      : { ok: true, path: out, skipped: true };

  if (opts.json) {
    console.log(JSON.stringify({ sink, out, written, report }, null, 2));
  } else {
    console.log(
      `status=${report.status} samples=${report.baseline.samples} observed=${report.observed} alerts=${report.alerts.length} suppressed=${report.suppressed}`,
    );
    for (const alert of report.alerts) {
      console.log(
        `ALERT ${alert.kind} run=${alert.runId} pipeline=${alert.pipelineId} cost=${alert.gates.cost.admitted ? "admitted" : "rejected"} leakage=${alert.gates.leakage.status} — ${alert.reason}`,
      );
    }
    if (report.alerts.length > 0) {
      if (written.skipped) console.log("alert append skipped (--no-write)");
      else console.log(written.ok ? `alerts appended: ${written.path}` : `alert write failed: ${written.error}`);
    }
  }
  return report.status === "ready" ? 0 : 2;
}

main().then((code) => {
  process.exitCode = code;
});
