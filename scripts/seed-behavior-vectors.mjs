#!/usr/bin/env node
/**
 * claw-rsi — seed the behavior-vector sink from devclaw execution logs.
 *
 * One-off / backfill helper. It loads devclaw's OWN extractor implementation
 * (single source of truth) via an explicit module path — never a sibling-repo
 * test path and never a duplicated parser.
 *
 * Usage:
 *   node scripts/seed-behavior-vectors.mjs \
 *     --logs <execution-logs dir> --out <vectors.jsonl> \
 *     [--module <devclaw/dist_ts/src/process/behavior-vector.js>] [--append]
 *   (or set DEVCLAW_BEHAVIOR_VECTOR_MODULE)
 *
 * Exit: 0 = seeded · 2 = extractor module unavailable · 3 = usage/IO error.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

function parseArgs(argv) {
  const opts = { append: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--logs") opts.logs = argv[++i];
    else if (arg === "--out") opts.out = argv[++i];
    else if (arg === "--module") opts.module = argv[++i];
    else if (arg === "--append") opts.append = true;
    else if (arg === "--help" || arg === "-h") opts.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(String(err.message ?? err));
    return 3;
  }
  if (opts.help) {
    console.log(
      "usage: node scripts/seed-behavior-vectors.mjs --logs <dir> --out <vectors.jsonl> [--module <path>] [--append]",
    );
    return 0;
  }
  if (!opts.logs || !opts.out) {
    console.error("--logs and --out are required");
    return 3;
  }

  const modulePath =
    opts.module ?? process.env.DEVCLAW_BEHAVIOR_VECTOR_MODULE ?? "";
  if (modulePath.length === 0) {
    console.error(
      "devclaw behavior-vector module not specified (--module or DEVCLAW_BEHAVIOR_VECTOR_MODULE)",
    );
    return 2;
  }
  const resolved = path.resolve(modulePath);
  if (!fs.existsSync(resolved)) {
    console.error(`extractor module unavailable: ${resolved}`);
    return 2;
  }

  let extractor;
  let sinker;
  try {
    const require = createRequire(pathToFileURL(resolved));
    const mod = require(resolved);
    extractor = mod.extractBehaviorVector;
    sinker = mod.pushBehaviorVector;
  } catch (err) {
    console.error(`failed to load extractor module: ${err instanceof Error ? err.message : err}`);
    return 2;
  }
  if (typeof extractor !== "function" || typeof sinker !== "function") {
    console.error("extractor module does not export extractBehaviorVector/pushBehaviorVector");
    return 2;
  }

  let files;
  try {
    files = fs
      .readdirSync(opts.logs)
      .filter((name) => name.endsWith(".json"))
      .sort();
  } catch (err) {
    console.error(`cannot read logs dir ${opts.logs}: ${err instanceof Error ? err.message : err}`);
    return 3;
  }

  const shouldSeed = !opts.append;
  if (!shouldSeed) fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
  if (shouldSeed && fs.existsSync(opts.out)) fs.rmSync(opts.out);

  let extracted = 0;
  const skipped = [];
  for (const name of files) {
    const file = path.join(opts.logs, name);
    let log;
    try {
      log = JSON.parse(fs.readFileSync(file, "utf-8"));
    } catch {
      skipped.push({ file: name, reason: "unreadable-json" });
      continue;
    }
    if (!Array.isArray(log?.stdout) || !Array.isArray(log?.errors)) {
      skipped.push({ file: name, reason: "not-an-execution-log" });
      continue;
    }
    let vector;
    try {
      vector = extractor(log);
    } catch (err) {
      skipped.push({
        file: name,
        reason: `extract-failed: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }
    const pushed = sinker(vector, { projectRoot: path.dirname(path.resolve(opts.out)), sink: opts.out });
    if (!pushed.ok) {
      console.error(`write failed for ${name}: ${pushed.error}`);
      return 3;
    }
    extracted += 1;
  }

  console.log(
    JSON.stringify(
      { logs: files.length, extracted, skipped, out: path.resolve(opts.out) },
      null,
      2,
    ),
  );
  return extracted > 0 ? 0 : 2;
}

process.exitCode = main();
