/**
 * Extended module health collectors — bridge to remaining claw-* services.
 *
 * Metrics for: claw-eva, claw-obs, claw-link, claw-net
 */
import * as fs from "fs";
import * as path from "path";
import type { MetricCollector } from "./observer.js";

function clamp(v: number): number { return Math.max(0, Math.min(1, v)); }
function fileExists(p: string): boolean { try { fs.accessSync(p, fs.constants.R_OK); return true; } catch { return false; } }
function readJsonFile(p: string): Record<string, unknown> | null {
  try { return JSON.parse(fs.readFileSync(p, "utf-8")) as Record<string, unknown>; } catch { return null; }
}

function checkModuleAvailable(name: string): boolean {
  try { require(name); return true; } catch { return false; }
}

function coverageFromDir(projectDir: string): number {
  const bases = [path.join(process.cwd(), "..", projectDir, "coverage"), path.join(process.cwd(), "coverage")];
  for (const base of bases) {
    const p = path.join(base, "coverage-summary.json");
    if (!fileExists(p)) continue;
    const data = readJsonFile(p);
    const total = data?.total as Record<string, Record<string, number>> | undefined;
    if (total) return clamp(((total.lines?.pct ?? 0) * 0.4 + (total.functions?.pct ?? 0) * 0.3 + (total.branches?.pct ?? 0) * 0.3) / 100);
  }
  return -1;
}

function makeHealthCollector(moduleName: string, projectDir: string): () => number {
  return () => {
    try {
      if (!checkModuleAvailable(moduleName)) return 0.3;
      const cov = coverageFromDir(projectDir);
      return cov >= 0 ? cov : 0.8;
    } catch { return 0.3; }
  };
}

function makeCoverageCollector(moduleName: string, projectDir: string): () => number {
  return () => {
    try {
      if (!checkModuleAvailable(moduleName)) return 0.3;
      const cov = coverageFromDir(projectDir);
      return cov >= 0 ? cov : 0.3;
    } catch { return 0.3; }
  };
}

function makePerfCollector(moduleName: string, projectDir: string): () => number {
  return () => {
    try {
      if (!checkModuleAvailable(moduleName)) return 0.3;
      const testPaths = [path.join(process.cwd(), "..", projectDir, "test-results.json")];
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
  };
}

// ── claw-eva ──────────────────────────────────────────────────────────

export const evaHealthCollector = makeHealthCollector("claw-eva", "claw-eva");
export const evaCoverageCollector = makeCoverageCollector("claw-eva", "claw-eva");
export const evaPerformanceCollector = makePerfCollector("claw-eva", "claw-eva");

export function createEvaCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];
  return [
    { metricName: "evaHealth", label: "claw-eva", collector: evaHealthCollector },
    { metricName: "evaCoverage", label: "claw-eva", collector: evaCoverageCollector },
    { metricName: "evaPerformance", label: "claw-eva", collector: evaPerformanceCollector },
  ];
}

// ── claw-obs ──────────────────────────────────────────────────────────

export const obsHealthCollector = makeHealthCollector("claw-obs", "claw-obs");
export const obsCoverageCollector = makeCoverageCollector("claw-obs", "claw-obs");
export const obsPerformanceCollector = makePerfCollector("claw-obs", "claw-obs");

export function createObsCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];
  return [
    { metricName: "obsHealth", label: "claw-obs", collector: obsHealthCollector },
    { metricName: "obsCoverage", label: "claw-obs", collector: obsCoverageCollector },
    { metricName: "obsPerformance", label: "claw-obs", collector: obsPerformanceCollector },
  ];
}

// ── claw-link ─────────────────────────────────────────────────────────

export const linkHealthCollector = makeHealthCollector("claw-link", "claw-link");
export const linkCoverageCollector = makeCoverageCollector("claw-link", "claw-link");
export const linkPerformanceCollector = makePerfCollector("claw-link", "claw-link");

export function createLinkCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];
  return [
    { metricName: "linkHealth", label: "claw-link", collector: linkHealthCollector },
    { metricName: "linkCoverage", label: "claw-link", collector: linkCoverageCollector },
    { metricName: "linkPerformance", label: "claw-link", collector: linkPerformanceCollector },
  ];
}

// ── claw-net ──────────────────────────────────────────────────────────

export const netHealthCollector = makeHealthCollector("claw-net", "claw-net");
export const netCoverageCollector = makeCoverageCollector("claw-net", "claw-net");
export const netPerformanceCollector = makePerfCollector("claw-net", "claw-net");

export function createNetCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];
  return [
    { metricName: "netHealth", label: "claw-net", collector: netHealthCollector },
    { metricName: "netCoverage", label: "claw-net", collector: netCoverageCollector },
    { metricName: "netPerformance", label: "claw-net", collector: netPerformanceCollector },
  ];
}

// ── neoclaw ──────────────────────────────────────────────────────────

export const neoclawHealthCollector = makeHealthCollector("neoclaw", "neoclaw");
export const neoclawCoverageCollector = makeCoverageCollector("neoclaw", "neoclaw");
export const neoclawPerformanceCollector = makePerfCollector("neoclaw", "neoclaw");

export function createNeoclawCollectors(
  opts?: { enabled?: boolean },
): Array<{ metricName: string; label: string; collector: MetricCollector }> {
  if (opts?.enabled === false) return [];
  return [
    { metricName: "neoclawHealth", label: "neoclaw", collector: neoclawHealthCollector },
    { metricName: "neoclawCoverage", label: "neoclaw", collector: neoclawCoverageCollector },
    { metricName: "neoclawPerformance", label: "neoclaw", collector: neoclawPerformanceCollector },
  ];
}
