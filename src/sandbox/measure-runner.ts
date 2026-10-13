/**
 * claw-rsi v6.6.0 — Sandbox measure-loop: measure runner (design §5.1/§1.3).
 *
 * Runs one measurement command and reads two artifacts:
 *  - the JSON reporter (MAIN metric): test counts — **written even when tests
 *    fail**, so the main metric survives the failure scenario (spike finding ①);
 *  - the coverage summary (BEST-EFFORT): absent on failure ⇒ its keys are
 *    OMITTED, never filled with 0 (no fabrication).
 *
 * A non-zero exit is NOT itself a failure: with a failing test the reporter still
 * lands and the counts (incl. `failed`) are the signal. Only a missing/unparseable
 * reporter means the main metric was lost (`ok: false`).
 */

import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Placeholder the DEFAULT runner substitutes with this measurement's actual
 * reporter path (before/after differ). The injected runner path is untouched —
 * test-only callers keep their own command semantics.
 */
export const JSON_OUTPUT_TOKEN = "{jsonOutputFile}";

/**
 * Substitute the `{jsonOutputFile}` token with this measurement's actual reporter
 * path (before/after differ). Returns `null` when the token is ABSENT: the default
 * runner has no other injection point, so the caller fails closed (ruling §2).
 */
export function substituteOutputToken(command: string, jsonOutputFile: string): string | null {
  if (!command.includes(JSON_OUTPUT_TOKEN)) return null;
  return command.split(JSON_OUTPUT_TOKEN).join(jsonOutputFile);
}

/** Actionable fail-closed error — states the fix, not a vague failure (ruling §2). */
function missingTokenError(jsonOutputFile: string): string {
  const example = `npx vitest run --reporter=json --outputFile=${JSON_OUTPUT_TOKEN}`;
  return (
    `measurement command is missing the ${JSON_OUTPUT_TOKEN} token; the default runner ` +
    `substitutes it with this measurement's reporter path (before/after differ). ` +
    `Correct form, e.g.: ${example} ` +
    `(for this measurement it resolves to --outputFile=${jsonOutputFile}).`
  );
}

/** Injectable command runner (tests stub it; production shells out). */
export type MeasureCommandRunner = (
  command: string,
  cwd: string,
  timeoutMs: number,
) => { exitCode: number; stdout: string; stderr: string };

const defaultRunner: MeasureCommandRunner = (command, cwd, timeoutMs) => {
  try {
    const stdout = execSync(command, {
      cwd,
      timeout: timeoutMs,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { exitCode: 0, stdout, stderr: "" };
  } catch (err) {
    const e = err as { status?: number | null; stdout?: string; stderr?: string; killed?: boolean; signal?: string };
    return {
      exitCode: typeof e.status === "number" ? e.status : e.killed ? 124 : 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? (err instanceof Error ? err.message : String(err)),
    };
  }
};

export interface MeasureRunnerOptions {
  cwd: string;
  command: string;
  /** Hard timeout (design §3.4: 60s). */
  timeoutMs: number;
  /** JSON reporter output path (vitest `--outputFile`). */
  jsonOutputFile: string;
  /** Coverage summary path (vitest `coverage/coverage-summary.json`), best-effort. */
  coverageSummaryFile: string;
  run?: MeasureCommandRunner;
}

export interface MeasureResult {
  ok: boolean;
  /** Main metric (tests/failed/testsPassed) always; coverage keys only when the artifact exists. */
  metrics: Record<string, number> | null;
  error?: string;
  /** Raw exit code (informational; a non-zero code alone is not a failure here). */
  exitCode: number;
  /** The command ACTUALLY executed — token substituted for the default runner
   *  (ruling §3: the run-ledger records this, not the author's template). */
  effectiveCommand: string;
}

function readJson(file: string): unknown | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch {
    return null;
  }
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Parse the JSON reporter's top-level test counts into the main metric vector. */
function mainMetrics(reporter: unknown): Record<string, number> | null {
  if (typeof reporter !== "object" || reporter === null) return null;
  const r = reporter as Record<string, unknown>;
  const tests = num(r.numTotalTests);
  const passed = num(r.numPassedTests);
  const failed = num(r.numFailedTests);
  if (tests === null || passed === null || failed === null) return null;
  return { tests, testsPassed: passed, failed };
}

/** Best-effort coverage keys — omitted entirely when the artifact is absent. */
function coverageMetrics(summary: unknown): Record<string, number> {
  if (typeof summary !== "object" || summary === null) return {};
  const total = (summary as Record<string, unknown>).total;
  if (typeof total !== "object" || total === null) return {};
  const t = total as Record<string, { pct?: unknown }>;
  const pick = (k: string): number | null => num(t[k]?.pct);
  const out: Record<string, number> = {};
  const lines = pick("lines");
  const stmts = pick("statements");
  const funcs = pick("functions");
  const branches = pick("branches");
  if (lines !== null) out.coverageLinesPct = lines;
  if (stmts !== null) out.coverageStatementsPct = stmts;
  if (funcs !== null) out.coverageFunctionsPct = funcs;
  if (branches !== null) out.coverageBranchesPct = branches;
  return out;
}

/**
 * Run the measurement command and assemble the metric vector. The JSON reporter
 * is authoritative for `ok`; coverage augments only when present.
 */
export function runMeasurement(opts: MeasureRunnerOptions): MeasureResult {
  const usingInjected = opts.run !== undefined;
  const run = opts.run ?? defaultRunner;

  // The token contract binds the DEFAULT runner only: an injected runner keeps its
  // own command semantics (test-only path, ruling §5), so it is executed verbatim.
  let effectiveCommand = opts.command;
  if (!usingInjected) {
    const substituted = substituteOutputToken(opts.command, opts.jsonOutputFile);
    if (substituted === null) {
      return {
        ok: false,
        metrics: null,
        exitCode: 0,
        effectiveCommand: opts.command,
        error: missingTokenError(opts.jsonOutputFile),
      };
    }
    effectiveCommand = substituted;
  }

  const { exitCode } = run(effectiveCommand, opts.cwd, opts.timeoutMs);

  const reporter = readJson(opts.jsonOutputFile);
  const main = mainMetrics(reporter);
  if (main === null) {
    return {
      ok: false,
      metrics: null,
      exitCode,
      effectiveCommand,
      error: `JSON reporter missing/unreadable at ${opts.jsonOutputFile}`,
    };
  }

  const metrics = { ...main, ...coverageMetrics(readJson(opts.coverageSummaryFile)) };
  return { ok: true, metrics, exitCode, effectiveCommand };
}

/** Default artifact paths for a worktree root (matches the design's vitest invocation). */
export function defaultArtifactPaths(cwd: string): { jsonOutputFile: string; coverageSummaryFile: string } {
  return {
    jsonOutputFile: path.join(cwd, ".measure", "report.json"),
    coverageSummaryFile: path.join(cwd, "coverage", "coverage-summary.json"),
  };
}
