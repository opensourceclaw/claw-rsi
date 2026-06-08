/**
 * claw-ctx health collectors — bridge to claw-ctx engine.
 *
 * Graceful fallback: if claw-ctx is unavailable, each collector returns
 * a neutral default.
 *
 * Metrics:
 *   - ctxHealthCollector:      claw-ctx engine health status
 *   - ctxCoverageCollector:    coverage score from vitest reports
 *   - ctxPerformanceCollector: compaction & token-budget performance
 */
import * as fs from "fs";
import * as path from "path";
import type { MetricCollector } from "./observer.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clamp(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function fileExists(p: string): boolean {
  try { fs.accessSync(p, fs.constants.R_OK); return true; } catch { return false; }
}

function readJsonFile(p: string): Record<string, unknown> | null {
  try { return JSON.parse(fs.readFileSync(p, "utf-8")) as Record<string, unknown>; }
  catch { return null; }
}

// ---------------------------------------------------------------------------
// ctxHealthCollector — claw-ctx engine health
// ---------------------------------------------------------------------------

let _healthChecked = false;
let _ctxAvailable = false;

function checkCtxAvailable(): boolean {
  if (_healthChecked) return _ctxAvailable;
  _healthChecked = true;
  try {
    require("claw-ctx");
    _ctxAvailable = true;
  } catch {
    _ctxAvailable = false;
  }
  return _ctxAvailable;
}

export function ctxHealthCollector(): number {
  try {
    if (!checkCtxAvailable()) return 0.3;

    // Read claw-ctx coverage as a proxy for health
    const covDirs = [
      path.join(process.cwd(), "..", "claw-ctx", "coverage"),
      path.join(process.cwd(), "coverage"),
    ];

    for (const dir of covDirs) {
      const covFile = path.join(dir, "coverage-summary.json");
      if (fileExists(covFile)) {
        const data = readJsonFile(covFile);
        const total = data?.total as Record<string, Record<string, number>> | undefined;
        if (total?.lines?.pct !== undefined) {
          return clamp(total.lines.pct / 100);
        }
      }
    }

    // claw-ctx is available but no coverage data — assume healthy
    return 0.8;
  } catch {
    return 0.3;
  }
}

// ---------------------------------------------------------------------------
// ctxCoverageCollector — reads claw-ctx vitest coverage
// ---------------------------------------------------------------------------

export function ctxCoverageCollector(): number {
  try {
    if (!checkCtxAvailable()) return 0.3;

    const formats = ["coverage-summary.json", "coverage-final.json"];
    const bases = [
      path.join(process.cwd(), "..", "claw-ctx", "coverage"),
      path.join(process.cwd(), "coverage"),
    ];

    for (const base of bases) {
      for (const fmt of formats) {
        const p = path.join(base, fmt);
        if (!fileExists(p)) continue;
        const data = readJsonFile(p);
        if (!data) continue;

        // coverage-summary.json format
        const total = data.total as Record<string, Record<string, number>> | undefined;
        if (total) {
          const lines = total.lines?.pct ?? total.statements?.pct ?? 0;
          const fns = total.functions?.pct ?? 0;
          const branches = total.branches?.pct ?? 0;
          return clamp((lines * 0.4 + fns * 0.3 + branches * 0.3) / 100);
        }
      }
    }

    return 0.3; // no coverage data found
  } catch {
    return 0.3;
  }
}

// ---------------------------------------------------------------------------
// ctxPerformanceCollector — compaction & token-budget performance
// ---------------------------------------------------------------------------

export function ctxPerformanceCollector(): number {
  try {
    if (!checkCtxAvailable()) return 0.3;

    // Check benchmark results
    const benchPaths = [
      path.join(process.cwd(), "..", "claw-ctx", "benchmark-results.json"),
      path.join(process.cwd(), "benchmark-results.json"),
    ];

    for (const bp of benchPaths) {
      const data = readJsonFile(bp);
      if (data?.avgLatencyMs !== undefined) {
        const avg = data.avgLatencyMs as number;
        if (avg < 5) return 0.95;
        if (avg < 20) return 0.7;
        if (avg < 50) return 0.5;
        return 0.3;
      }
    }

    // Check test results as proxy for performance
    const testPaths = [
      path.join(process.cwd(), "..", "claw-ctx", "test-results.json"),
    ];

    for (const tp of testPaths) {
      const data = readJsonFile(tp);
      if (data?.numPassedTests !== undefined) {
        const passed = (data.numPassedTests as number) ?? 0;
        const total = (data.numTotalTests as number) ?? 1;
        return total > 0 ? clamp(passed / total) : 0.5;
      }
    }

    return 0.5;
  } catch {
    return 0.3;
  }
}

// ---------------------------------------------------------------------------
// CtxCollectors factory
// ---------------------------------------------------------------------------

export function createCtxCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];

  return [
    { metricName: "ctxHealth",       label: "claw-ctx", collector: ctxHealthCollector },
    { metricName: "ctxCoverage",      label: "claw-ctx", collector: ctxCoverageCollector },
    { metricName: "ctxPerformance",   label: "claw-ctx", collector: ctxPerformanceCollector },
  ];
}
