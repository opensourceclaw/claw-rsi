import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { runMeasurement, JSON_OUTPUT_TOKEN, type MeasureCommandRunner } from "../../src/sandbox/measure-runner.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "measure-"));
}

const reporter = (total: number, passed: number, failed: number) =>
  JSON.stringify({ numTotalTests: total, numPassedTests: passed, numFailedTests: failed, success: failed === 0 });

const coverage = (lines: number, branches: number) =>
  JSON.stringify({
    total: {
      lines: { pct: lines },
      statements: { pct: lines },
      functions: { pct: 100 },
      branches: { pct: branches },
    },
  });

describe("sandbox/measure-runner — main metric survives failure, coverage is best-effort", () => {
  it("parses the JSON reporter via a real stub command (node -e) with the token", () => {
    const dir = tmp();
    const out = path.join(dir, "report.json");
    // Default runner: the command carries the token, substituted with this run's path.
    const command = `node -e "require('fs').writeFileSync('${JSON_OUTPUT_TOKEN}', JSON.stringify({numTotalTests:666,numPassedTests:666,numFailedTests:0}))"`;
    const result = runMeasurement({
      cwd: dir,
      command,
      timeoutMs: 10_000,
      jsonOutputFile: out,
      coverageSummaryFile: path.join(dir, "coverage", "coverage-summary.json"),
    });
    expect(result.ok).toBe(true);
    expect(result.metrics).toEqual({ tests: 666, testsPassed: 666, failed: 0 });
    expect(result.effectiveCommand).toBe(command.split(JSON_OUTPUT_TOKEN).join(out));
    expect(result.effectiveCommand).not.toContain(JSON_OUTPUT_TOKEN);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("substitutes the token per measurement ⇒ before/after write & read DISTINCT files", () => {
    const dir = tmp();
    const before = path.join(dir, "before.json");
    const after = path.join(dir, "after.json");
    const command = `node -e "require('fs').writeFileSync('${JSON_OUTPUT_TOKEN}', JSON.stringify({numTotalTests:666,numPassedTests:666,numFailedTests:0}))"`;
    const runAt = (out: string) =>
      runMeasurement({
        cwd: dir,
        command,
        timeoutMs: 10_000,
        jsonOutputFile: out,
        coverageSummaryFile: path.join(dir, "coverage", "coverage-summary.json"),
      });
    const rb = runAt(before);
    const ra = runAt(after);
    expect(rb.ok && ra.ok).toBe(true);
    expect(fs.existsSync(before)).toBe(true);
    expect(fs.existsSync(after)).toBe(true);
    expect(rb.effectiveCommand).toContain("before.json");
    expect(ra.effectiveCommand).toContain("after.json");
    expect(rb.effectiveCommand).not.toBe(ra.effectiveCommand);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("fails closed with an actionable example when the token is absent (default runner)", () => {
    const dir = tmp();
    const result = runMeasurement({
      cwd: dir,
      command: "npx vitest run --reporter=json", // no token ⇒ no injection point
      timeoutMs: 1000,
      jsonOutputFile: path.join(dir, "report.json"),
      coverageSummaryFile: path.join(dir, "coverage", "coverage-summary.json"),
    });
    expect(result.ok).toBe(false);
    expect(result.metrics).toBeNull();
    expect(result.error).toContain(JSON_OUTPUT_TOKEN);
    expect(result.error).toMatch(/--outputFile=/); // the correct form is spelled out
    expect(result.effectiveCommand).toBe("npx vitest run --reporter=json");
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("keeps the main metric when tests FAIL (non-zero exit + reporter present)", () => {
    const dir = tmp();
    const out = path.join(dir, "report.json");
    fs.writeFileSync(out, reporter(680, 679, 1));
    const run: MeasureCommandRunner = () => ({ exitCode: 1, stdout: "", stderr: "" });
    const result = runMeasurement({
      cwd: dir,
      command: "stub",
      timeoutMs: 1000,
      jsonOutputFile: out,
      coverageSummaryFile: path.join(dir, "coverage", "coverage-summary.json"),
      run,
    });
    expect(result.ok).toBe(true);
    expect(result.metrics).toMatchObject({ tests: 680, testsPassed: 679, failed: 1 });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("omits coverage keys (never fills 0) when the coverage artifact is missing", () => {
    const dir = tmp();
    const out = path.join(dir, "report.json");
    fs.writeFileSync(out, reporter(679, 679, 0));
    const run: MeasureCommandRunner = () => ({ exitCode: 0, stdout: "", stderr: "" });
    const result = runMeasurement({
      cwd: dir,
      command: "stub",
      timeoutMs: 1000,
      jsonOutputFile: out,
      coverageSummaryFile: path.join(dir, "coverage", "coverage-summary.json"),
      run,
    });
    expect(result.ok).toBe(true);
    expect(result.metrics).not.toHaveProperty("coverageLinesPct");
    expect(result.metrics).not.toHaveProperty("coverageBranchesPct");
    expect(Object.keys(result.metrics ?? {}).sort()).toEqual(["failed", "tests", "testsPassed"]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("adds coverage keys when the artifact is present", () => {
    const dir = tmp();
    const out = path.join(dir, "report.json");
    fs.writeFileSync(out, reporter(679, 679, 0));
    const cov = path.join(dir, "coverage", "coverage-summary.json");
    fs.mkdirSync(path.dirname(cov), { recursive: true });
    fs.writeFileSync(cov, coverage(92.85, 81.25));
    const run: MeasureCommandRunner = () => ({ exitCode: 0, stdout: "", stderr: "" });
    const result = runMeasurement({
      cwd: dir,
      command: "stub",
      timeoutMs: 1000,
      jsonOutputFile: out,
      coverageSummaryFile: cov,
      run,
    });
    expect(result.metrics).toMatchObject({ coverageLinesPct: 92.85, coverageBranchesPct: 81.25, coverageFunctionsPct: 100 });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("injected runner path is token-agnostic (test-only semantics preserved)", () => {
    const dir = tmp();
    const out = path.join(dir, "report.json");
    fs.writeFileSync(out, reporter(1, 1, 0));
    const seen: string[] = [];
    const run: MeasureCommandRunner = (c) => {
      seen.push(c);
      return { exitCode: 0, stdout: "", stderr: "" };
    };
    const result = runMeasurement({
      cwd: dir,
      command: "stub-no-token",
      timeoutMs: 1000,
      jsonOutputFile: out,
      coverageSummaryFile: path.join(dir, "coverage", "coverage-summary.json"),
      run,
    });
    expect(result.ok).toBe(true);
    expect(seen).toEqual(["stub-no-token"]); // executed verbatim; no token required
    expect(result.effectiveCommand).toBe("stub-no-token");
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("fails closed when the JSON reporter is absent (main metric lost)", () => {
    const dir = tmp();
    const run: MeasureCommandRunner = () => ({ exitCode: 1, stdout: "", stderr: "boom" });
    const result = runMeasurement({
      cwd: dir,
      command: "stub",
      timeoutMs: 1000,
      jsonOutputFile: path.join(dir, "report.json"),
      coverageSummaryFile: path.join(dir, "coverage", "coverage-summary.json"),
      run,
    });
    expect(result.ok).toBe(false);
    expect(result.metrics).toBeNull();
    expect(result.error).toMatch(/reporter missing/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
