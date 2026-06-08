/**
 * claw-sec health collectors — bridge to claw-sec security layer.
 *
 * Metrics: secHealth, secCoverage, secPerformance
 */
import * as fs from "fs";
import * as path from "path";
import type { MetricCollector } from "./observer.js";

function clamp(v: number): number { return Math.max(0, Math.min(1, v)); }
function fileExists(p: string): boolean { try { fs.accessSync(p, fs.constants.R_OK); return true; } catch { return false; } }
function readJsonFile(p: string): Record<string, unknown> | null {
  try { return JSON.parse(fs.readFileSync(p, "utf-8")) as Record<string, unknown>; } catch { return null; }
}

let _secAvailable: boolean | null = null;
function checkSecAvailable(): boolean {
  if (_secAvailable !== null) return _secAvailable;
  try { require("claw-sec"); _secAvailable = true; } catch { _secAvailable = false; }
  return _secAvailable;
}

export function secHealthCollector(): number {
  try {
    if (!checkSecAvailable()) return 0.3;
    const covDirs = [path.join(process.cwd(), "..", "claw-sec", "coverage"), path.join(process.cwd(), "coverage")];
    for (const dir of covDirs) {
      const covFile = path.join(dir, "coverage-summary.json");
      if (fileExists(covFile)) {
        const data = readJsonFile(covFile);
        const total = data?.total as Record<string, Record<string, number>> | undefined;
        if (total?.lines?.pct !== undefined) return clamp(total.lines.pct / 100);
      }
    }
    return 0.8;
  } catch { return 0.3; }
}

export function secCoverageCollector(): number {
  try {
    if (!checkSecAvailable()) return 0.3;
    const bases = [path.join(process.cwd(), "..", "claw-sec", "coverage"), path.join(process.cwd(), "coverage")];
    for (const base of bases) {
      const p = path.join(base, "coverage-summary.json");
      if (!fileExists(p)) continue;
      const data = readJsonFile(p);
      const total = data?.total as Record<string, Record<string, number>> | undefined;
      if (total) return clamp(((total.lines?.pct ?? 0) * 0.4 + (total.functions?.pct ?? 0) * 0.3 + (total.branches?.pct ?? 0) * 0.3) / 100);
    }
    return 0.3;
  } catch { return 0.3; }
}

export function secPerformanceCollector(): number {
  try {
    if (!checkSecAvailable()) return 0.3;
    const testPaths = [path.join(process.cwd(), "..", "claw-sec", "test-results.json")];
    for (const tp of testPaths) {
      const data = readJsonFile(tp);
      if (data?.numPassedTests !== undefined) {
        const passed = (data.numPassedTests as number) ?? 0;
        const total = (data.numTotalTests as number) ?? 1;
        return total > 0 ? clamp(passed / total) : 0.5;
      }
    }
    return 0.5;
  } catch { return 0.3; }
}

export function createSecCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];
  return [
    { metricName: "secHealth", label: "claw-sec", collector: secHealthCollector },
    { metricName: "secCoverage", label: "claw-sec", collector: secCoverageCollector },
    { metricName: "secPerformance", label: "claw-sec", collector: secPerformanceCollector },
  ];
}
