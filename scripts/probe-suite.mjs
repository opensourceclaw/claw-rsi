#!/usr/bin/env node
/**
 * claw-rsi environment probe suite (S4 second environment A).
 *
 * Runs the SAME deterministic probes locally and on a GitHub Actions runner and
 * writes one execution-log-shaped record (stdout/errors/files/config +
 * provenance) for comparison. No credentials, no dependencies beyond Node.
 *
 *   node scripts/probe-suite.mjs \
 *     --out .devclaw/execution-logs/probe-ci-1.json \
 *     --mode ci \
 *     [--no-network] [--replay-card <card.json>]
 *
 * A missing optional tool is an environment fact (config.tools), not an error.
 * Unexpected probe failures land in errors[] and never prevent the log write.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import * as https from "node:https";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--no-network") out.noNetwork = true;
    else if (arg === "--out") out.out = argv[++i];
    else if (arg.startsWith("--out=")) out.out = arg.slice("--out=".length);
    else if (arg === "--mode") out.mode = argv[++i];
    else if (arg.startsWith("--mode=")) out.mode = arg.slice("--mode=".length);
    else if (arg === "--replay-card") out.replayCard = argv[++i];
    else if (arg.startsWith("--replay-card=")) out.replayCard = arg.slice("--replay-card=".length);
    else if (arg === "--help" || arg === "-h") out.help = true;
    else {
      console.error(`unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return out;
}

function toolVersion(cmd, args) {
  try {
    const out = execFileSync(cmd, args, {
      encoding: "utf-8",
      timeout: 3_000,
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}

function probeNetwork() {
  return new Promise((resolve) => {
    const started = Date.now();
    const req = https.request(
      { hostname: "registry.npmjs.org", path: "/", method: "HEAD", timeout: 5_000 },
      (res) => {
        res.resume();
        resolve({
          checked: true,
          ok: (res.statusCode ?? 0) > 0,
          status: res.statusCode ?? null,
          latencyMs: Date.now() - started,
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (err) =>
      resolve({
        checked: true,
        ok: false,
        status: null,
        latencyMs: Date.now() - started,
        error: err.message,
      }),
    );
    req.end();
  });
}

function replayVerdict(card, tools) {
  const reasons = [];
  const required = ["node", "git"];
  const missing = required.filter((tool) => tools[tool] === null || tools[tool] === undefined);
  if (missing.length > 0) {
    return { verdict: "not-applicable", reasons: [`missing tools: ${missing.join(", ")}`] };
  }
  const layer = card.failureLayer ?? card.type;
  if (layer === "trajectory" && String(card.source ?? "").includes("devclaw-substage-failed")) {
    return {
      verdict: "needs-rewrite",
      reasons: [
        "card targets devclaw pipeline substage events; the probe environment has no devclaw pipeline run",
      ],
    };
  }
  if (layer === "contract" || layer === "action") {
    return { verdict: "applicable", reasons: [`required tools present: ${required.join(", ")}`] };
  }
  return {
    verdict: "needs-rewrite",
    reasons: [`layer ${String(layer)} has no deterministic probe check`],
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("usage: probe-suite.mjs [--out <file>] [--mode local|ci] [--no-network] [--replay-card <file>]");
    return;
  }
  const mode =
    args.mode ?? (process.env.GITHUB_ACTIONS === "true" ? "ci" : "local");
  const out = path.resolve(args.out ?? "probe.json");
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();

  const stdout = [];
  const errors = [];
  const files = {};
  const timings = {};

  const probe = (name, fn) => {
    const t0 = Date.now();
    try {
      const detail = fn();
      const ms = Date.now() - t0;
      timings[name] = ms;
      stdout.push(`probe ${name}: ok${detail !== undefined ? ` ${detail}` : ""} (${ms}ms)`);
    } catch (err) {
      const ms = Date.now() - t0;
      timings[name] = ms;
      const message = err instanceof Error ? err.message : String(err);
      errors.push({ error: `probe ${name} failed: ${message}`, context: `probe=${name} mode=${mode}` });
      stdout.push(`probe ${name}: failed (${ms}ms)`);
    }
  };

  probe("compute", () => {
    let sum = 0;
    for (let i = 0; i < 5_000_000; i++) sum = (sum + i) % 1_000_003;
    return `sum=${sum}`;
  });
  probe("json", () => {
    const value = Array.from({ length: 1_000 }, (_, i) => ({ i, s: `v${i}` }));
    for (let i = 0; i < 200; i++) JSON.parse(JSON.stringify(value));
    return "200x1000";
  });
  probe("file-io", () => {
    const file = path.join(os.tmpdir(), `claw-rsi-probe-${process.pid}-${Date.now()}.txt`);
    fs.writeFileSync(file, "x".repeat(1024 * 1024), "utf-8");
    const size = fs.statSync(file).size;
    fs.rmSync(file, { force: true });
    files[file] = "probe-temp";
    return `1MiB=${size}`;
  });
  probe("child-process", () => {
    execFileSync(process.execPath, ["-e", "process.exit(0)"], { timeout: 5_000 });
    return "node -e exit 0";
  });

  const tools = {
    node: process.version,
    npm: toolVersion("npm", ["--version"]),
    git: toolVersion("git", ["--version"]),
    docker: toolVersion("docker", ["--version"]),
    podman: toolVersion("podman", ["--version"]),
    python3: toolVersion("python3", ["--version"]),
    jq: toolVersion("jq", ["--version"]),
  };

  const network = args.noNetwork
    ? { checked: false, ok: false, status: null, latencyMs: null }
    : await probeNetwork();

  const runnerKeys = [
    "CI",
    "GITHUB_ACTIONS",
    "GITHUB_RUN_ID",
    "GITHUB_WORKFLOW",
    "RUNNER_OS",
    "RUNNER_ARCH",
    "RUNNER_NAME",
  ];
  const runner = {};
  for (const key of runnerKeys) runner[key] = process.env[key] ?? null;

  let replay;
  if (args.replayCard !== undefined) {
    try {
      const card = JSON.parse(fs.readFileSync(args.replayCard, "utf-8"));
      replay = { cardId: card.id ?? null, ...replayVerdict(card, tools) };
      stdout.push(`replay ${replay.cardId}: ${replay.verdict}`);
    } catch (err) {
      errors.push({
        error: `replay card failed: ${err instanceof Error ? err.message : String(err)}`,
        context: `card=${args.replayCard}`,
      });
      replay = { cardId: null, verdict: "not-applicable", reasons: ["card unreadable"] };
    }
  }

  const endedAt = new Date().toISOString();
  const metrics = {
    ...timings,
    probeDurationMs: Date.now() - startedMs,
    probeCount: Object.keys(timings).length,
    networkOk: network.checked && network.ok ? 1 : 0,
    toolCount: Object.values(tools).filter((value) => value !== null).length,
  };

  const log = {
    schemaVersion: 1,
    runId: `probe-${mode}-${startedMs}`,
    ledgerRef: `claw-rsi:${path.relative(process.cwd(), out)}`,
    project: "claw-rsi",
    session: mode,
    capturedAt: Date.now(),
    stdout,
    errors,
    files,
    config: {
      mode,
      metrics,
      chain: {
        platform: process.platform,
        release: os.release(),
        arch: process.arch,
        cpus: os.cpus().length,
        totalMemBytes: os.totalmem(),
      },
      runtime: { node: process.version, npm: tools.npm, git: tools.git },
      tools,
      network,
      runner,
      ...(replay !== undefined ? { replay } : {}),
    },
    startedAt,
    endedAt,
  };

  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = `${out}.tmp-${process.pid}-${Date.now()}`;
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(log, null, 2)}\n`, "utf-8");
    fs.renameSync(tmp, out);
  } catch (err) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {
      // best-effort
    }
    throw err;
  }
  console.log(JSON.stringify({ out, mode, metrics, errors: errors.length, replay }, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
