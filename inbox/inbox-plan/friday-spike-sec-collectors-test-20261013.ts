/**
 * claw-rsi — dedicated sec_collectors tests (spike candidate instantiation)
 *
 * Proposal (v6.5.0 cycle f4cced9cc0a0 "Increase test coverage", targetModule=test):
 * bridge test covers success paths only; this file adds failure/malformed/clamp/
 * factory paths. Same stub pattern as tests/collectors-bridge.test.ts (worker
 * threads forbid process.chdir; temp node_modules stubs satisfy require()).
 */
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from "vitest";
import * as path from "path";

vi.mock("fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("fs")>();
  return { ...actual, accessSync: vi.fn(), readFileSync: vi.fn() };
});

import * as fs from "fs";

import {
  secHealthCollector,
  secCoverageCollector,
  secPerformanceCollector,
  createSecCollectors,
} from "../src/sec_collectors.js";

const MODULE = "claw-sec";

beforeAll(() => {
  const dir = path.join(process.cwd(), "node_modules", MODULE);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.js"), "module.exports = { default: {} };");
});

afterAll(() => {
  fs.rmSync(path.join(process.cwd(), "node_modules", MODULE), { recursive: true, force: true });
});

afterEach(() => {
  vi.mocked(fs.accessSync).mockReset();
  vi.mocked(fs.readFileSync).mockReset();
});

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

describe("secHealthCollector", () => {
  it("reads lines.pct from coverage-summary.json and clamps to [0,1]", () => {
    mockFiles({ "coverage-summary.json": { total: { lines: { pct: 72.5 } } } });
    expect(secHealthCollector()).toBeCloseTo(0.725);
  });

  it("clamps out-of-range values (over 100 → 1, negative → 0)", () => {
    mockFiles({ "coverage-summary.json": { total: { lines: { pct: 150 } } } });
    expect(secHealthCollector()).toBe(1);
    mockFiles({ "coverage-summary.json": { total: { lines: { pct: -20 } } } });
    expect(secHealthCollector()).toBe(0);
  });

  it("falls back to 0.8 when no coverage file exists", () => {
    mockNoFiles();
    expect(secHealthCollector()).toBe(0.8);
  });

  it("falls back to 0.8 on malformed JSON", () => {
    mockFiles({ "coverage-summary.json": "{not json" });
    expect(secHealthCollector()).toBe(0.8);
  });

  it("falls back to 0.8 when total.lines.pct is missing", () => {
    mockFiles({ "coverage-summary.json": { total: {} } });
    expect(secHealthCollector()).toBe(0.8);
  });
});

describe("secCoverageCollector", () => {
  it("weights lines/functions/branches 0.4/0.3/0.3", () => {
    mockFiles({
      "coverage-summary.json": {
        total: { lines: { pct: 70 }, functions: { pct: 80 }, branches: { pct: 90 } },
      },
    });
    // 70*0.4 + 80*0.3 + 90*0.3 = 28 + 24 + 27 = 79 → 0.79
    expect(secCoverageCollector()).toBeCloseTo(0.79);
  });

  it("treats missing dimensions as 0 (honest weighting, no fabrication)", () => {
    mockFiles({ "coverage-summary.json": { total: { lines: { pct: 100 } } } });
    // 100*0.4 + 0 + 0 = 40 → 0.4
    expect(secCoverageCollector()).toBeCloseTo(0.4);
  });

  it("falls back to 0.3 when no coverage file exists", () => {
    mockNoFiles();
    expect(secCoverageCollector()).toBe(0.3);
  });
});

describe("secPerformanceCollector", () => {
  it("computes passed/total from test-results.json", () => {
    mockFiles({ "test-results.json": { numPassedTests: 8, numTotalTests: 10 } });
    expect(secPerformanceCollector()).toBeCloseTo(0.8);
  });

  it("returns 0.5 for zero-total results (no evidence ≠ failure)", () => {
    mockFiles({ "test-results.json": { numPassedTests: 0, numTotalTests: 0 } });
    expect(secPerformanceCollector()).toBe(0.5);
  });

  it("falls back to 0.5 when no results file exists", () => {
    mockNoFiles();
    expect(secPerformanceCollector()).toBe(0.5);
  });
});

describe("createSecCollectors", () => {
  it("returns empty array when explicitly disabled", () => {
    expect(createSecCollectors({ enabled: false })).toEqual([]);
  });

  it("registers three collectors with stable metric names", () => {
    const cols = createSecCollectors();
    expect(cols.map((c) => c.metricName)).toEqual(["secHealth", "secCoverage", "secPerformance"]);
    for (const c of cols) expect(typeof c.collector).toBe("function");
  });
});
