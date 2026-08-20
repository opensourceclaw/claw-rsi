/**
 * claw-rsi — gov/sec/ctx collector success-path tests (v2-COVERAGE)
 *
 * Temp node_modules stubs let the internal `require("claw-*")` resolve;
 * fs access is mocked via spies because worker threads forbid process.chdir.
 */
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from "vitest";
import * as path from "path";

vi.mock("fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("fs")>();
  return { ...actual, accessSync: vi.fn(), readFileSync: vi.fn() };
});

import * as fs from "fs";

import {
  govHealthCollector,
  govCoverageCollector,
  govPerformanceCollector,
  createGovCollectors,
} from "../src/gov_collectors.js";
import {
  secHealthCollector,
  secCoverageCollector,
  secPerformanceCollector,
  createSecCollectors,
} from "../src/sec_collectors.js";
import {
  ctxHealthCollector,
  ctxCoverageCollector,
  ctxPerformanceCollector,
  createCtxCollectors,
} from "../src/ctx_collectors.js";

const MODULES = ["claw-gov", "claw-sec", "claw-ctx"];

// files: relative-name → data. readFileSync throws for unregistered paths.
function mockFiles(files: Record<string, unknown | string>): void {
  vi.mocked(fs.accessSync).mockImplementation(() => {});
  vi.mocked(fs.readFileSync).mockImplementation((p) => {
    const pstr = String(p);
    for (const [key, value] of Object.entries(files)) {
      if (pstr.includes(key)) {
        return typeof value === "string" ? value : JSON.stringify(value);
      }
    }
    throw new Error("ENOENT: mocked");
  });
}

function mockNoFiles(): void {
  vi.mocked(fs.accessSync).mockImplementation(() => {
    throw new Error("ENOENT: mocked");
  });
  vi.mocked(fs.readFileSync).mockImplementation(() => {
    throw new Error("ENOENT: mocked");
  });
}

beforeAll(() => {
  for (const mod of MODULES) {
    const dir = path.join(process.cwd(), "node_modules", mod);
    // Registry-published package (package.json main → dist) would shadow the
    // stub and make require() load real code; rebuild a bare stub dir instead.
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.js"), "module.exports = { default: {} };");
  }
});

afterAll(() => {
  for (const mod of MODULES) {
    fs.rmSync(path.join(process.cwd(), "node_modules", mod), { recursive: true, force: true });
  }
});

afterEach(() => {
  vi.mocked(fs.accessSync).mockReset();
  vi.mocked(fs.readFileSync).mockReset();
});

describe("gov collectors success path", () => {
  it("health reads lines pct from coverage-summary.json", () => {
    mockFiles({ "coverage-summary.json": { total: { lines: { pct: 64 } } } });
    expect(govHealthCollector()).toBeCloseTo(0.64);
  });

  it("health falls back to 0.8 without coverage data", () => {
    mockNoFiles();
    expect(govHealthCollector()).toBe(0.8);
  });

  it("coverage blends lines/functions/branches", () => {
    mockFiles({
      "coverage-summary.json": {
        total: { lines: { pct: 64 }, functions: { pct: 50 }, branches: { pct: 100 } },
      },
    });
    // (64*0.4 + 50*0.3 + 100*0.3)/100
    expect(govCoverageCollector()).toBeCloseTo(0.706);
  });

  it("performance derives from test-results.json", () => {
    mockFiles({ "test-results.json": { numPassedTests: 8, numTotalTests: 10 } });
    expect(govPerformanceCollector()).toBeCloseTo(0.8);
  });

  it("performance returns 0.5 for zero tests and no results", () => {
    mockFiles({ "test-results.json": { numPassedTests: 0, numTotalTests: 0 } });
    expect(govPerformanceCollector()).toBe(0.5);
    mockNoFiles();
    expect(govPerformanceCollector()).toBe(0.5);
  });

  it("handles malformed JSON gracefully", () => {
    mockFiles({ "coverage-summary.json": "{broken" });
    expect(govHealthCollector()).toBe(0.8);
  });

  it("factory returns 3 entries or empty when disabled", () => {
    const entries = createGovCollectors();
    expect(entries.map((e) => e.metricName)).toEqual([
      "govHealth",
      "govCoverage",
      "govPerformance",
    ]);
    expect(createGovCollectors({ enabled: false })).toHaveLength(0);
    for (const e of entries) expect(typeof e.collector).toBe("function");
  });
});

describe("sec collectors success path", () => {
  it("health reads lines pct", () => {
    mockFiles({ "coverage-summary.json": { total: { lines: { pct: 75 } } } });
    expect(secHealthCollector()).toBeCloseTo(0.75);
  });

  it("coverage blends metrics, missing total falls through", () => {
    mockFiles({
      "coverage-summary.json": {
        total: { lines: { pct: 100 }, functions: { pct: 50 }, branches: { pct: 50 } },
      },
    });
    expect(secCoverageCollector()).toBeCloseTo(0.7);
    mockFiles({ "coverage-summary.json": { other: 1 } });
    expect(secCoverageCollector()).toBe(0.3);
  });

  it("performance uses test results", () => {
    mockFiles({ "test-results.json": { numPassedTests: 90, numTotalTests: 100 } });
    expect(secPerformanceCollector()).toBeCloseTo(0.9);
    mockNoFiles();
    expect(secPerformanceCollector()).toBe(0.5);
  });

  it("factory returns 3 entries or empty when disabled", () => {
    expect(createSecCollectors()).toHaveLength(3);
    expect(createSecCollectors({ enabled: false })).toHaveLength(0);
  });
});

describe("ctx collectors success path", () => {
  it("health reads lines pct, falls back to 0.8", () => {
    mockFiles({ "coverage-summary.json": { total: { lines: { pct: 40 } } } });
    expect(ctxHealthCollector()).toBeCloseTo(0.4);
    mockNoFiles();
    expect(ctxHealthCollector()).toBe(0.8);
  });

  it("coverage parses summary format", () => {
    mockFiles({
      "coverage-summary.json": {
        total: { lines: { pct: 50 }, statements: { pct: 60 }, functions: { pct: 40 }, branches: { pct: 20 } },
      },
    });
    expect(ctxCoverageCollector()).toBeCloseTo((50 * 0.4 + 40 * 0.3 + 20 * 0.3) / 100);
  });

  it("coverage ignores final-format data without total", () => {
    mockFiles({
      "coverage-final.json": { "a.ts": { s: { "0": 1, "1": 0 }, f: { "0": 1 }, b: { "0": 1 } } },
    });
    // ctxCoverageCollector only handles summary format (data.total); fallback 0.3
    expect(ctxCoverageCollector()).toBe(0.3);
  });

  it("performance maps benchmark latency buckets", () => {
    const buckets = [
      [3, 0.95],
      [10, 0.7],
      [30, 0.5],
      [100, 0.3],
    ];
    for (const [avg, expected] of buckets) {
      mockFiles({ "benchmark-results.json": { avgLatencyMs: avg } });
      expect(ctxPerformanceCollector()).toBeCloseTo(expected);
    }
  });

  it("performance falls back to test results then 0.5", () => {
    mockFiles({ "test-results.json": { numPassedTests: 7, numTotalTests: 10 } });
    expect(ctxPerformanceCollector()).toBeCloseTo(0.7);
    mockNoFiles();
    expect(ctxPerformanceCollector()).toBe(0.5);
  });

  it("factory returns 3 entries or empty when disabled", () => {
    expect(createCtxCollectors()).toHaveLength(3);
    expect(createCtxCollectors({ enabled: false })).toHaveLength(0);
  });
});
