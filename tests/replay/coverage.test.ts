/**
 * claw-rsi v6.0.0-beta.1 — coverage tests (design §4; review C-1 key lock).
 * The five required statistical keys and their semantics are locked here so
 * later edits cannot drift.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { computeReplayCoverage } from "../../src/replay/coverage.js";
import { runCoverageCli } from "../../src/replay/coverage-cli.js";

const REQUIRED_KEYS = ["total", "annotatable", "annotated", "unannotatable", "coverage"] as const;

function legacyRecord(id: string) {
  return {
    proposalId: id,
    title: `Proposal ${id}`,
    targetModule: "mem",
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: null,
    addedToQueueAt: 1,
    appliedAt: null,
    verifiedAt: null,
    recordedAt: 1,
  };
}

function annotatedRecord(id: string) {
  return {
    ...legacyRecord(id),
    trajectory: {
      annotations: [
        {
          decisionPoint: "proposal-selection",
          choice: { decisionPoint: "proposal-selection", maxPerCycle: 3 },
          source: "observed",
          evidence: "loop snapshot",
        },
      ],
      unannotatable: [],
      annotatedBy: "loop/1.0.0",
      annotatedAt: 2,
    },
  };
}

describe("computeReplayCoverage", () => {
  it("locks the five required statistical keys (C-1)", () => {
    const report = computeReplayCoverage([]);
    for (const key of REQUIRED_KEYS) {
      expect(report).toHaveProperty(key);
    }
    expect(typeof report.total).toBe("number");
    expect(typeof report.annotatable).toBe("number");
    expect(typeof report.annotated).toBe("number");
    expect(typeof report.unannotatable).toBe("number");
    expect(report.coverage === null || typeof report.coverage === "number").toBe(true);
  });

  it("legacy records: all unannotatable with explicit marks, coverage 0 (not null)", () => {
    const report = computeReplayCoverage([legacyRecord("a"), legacyRecord("b"), legacyRecord("c")]);

    expect(report.total).toBe(3);
    expect(report.annotatable).toBe(3);
    expect(report.annotated).toBe(0);
    expect(report.unannotatable).toBe(3);
    expect(report.coverage).toBe(0);
    for (const detail of report.records) {
      expect(detail.status).toBe("unannotatable");
      expect(detail.unannotatable).toHaveLength(5);
      expect(detail.annotations).toEqual([]);
    }
  });

  it("empty input: coverage null, 0/0 is not manufactured into a number", () => {
    const report = computeReplayCoverage([]);
    expect(report).toMatchObject({ total: 0, annotatable: 0, annotated: 0, unannotatable: 0, coverage: null });
  });

  it("fully annotated history: coverage 1", () => {
    const report = computeReplayCoverage([annotatedRecord("a"), annotatedRecord("b")]);
    expect(report).toMatchObject({ total: 2, annotatable: 2, annotated: 2, unannotatable: 0, coverage: 1 });
  });

  it("mixed history: coverage = annotated / (annotated + unannotatable)", () => {
    const report = computeReplayCoverage([annotatedRecord("a"), legacyRecord("b")]);
    expect(report).toMatchObject({ total: 2, annotatable: 2, annotated: 1, unannotatable: 1, coverage: 0.5 });
  });

  it("excludes structurally unusable entries from the denominator (skipped)", () => {
    const report = computeReplayCoverage([legacyRecord("a"), null, "junk", { proposalId: "x" }]);
    expect(report.total).toBe(4);
    expect(report.annotatable).toBe(1);
    expect(report.skipped).toHaveLength(3);
    for (const entry of report.skipped) {
      expect(entry.reason).toContain("minimal field face");
    }
  });

  it("ignores malformed persisted trajectory entries with a warning and falls back to marks", () => {
    const record = {
      ...legacyRecord("a"),
      trajectory: {
        annotations: [{ decisionPoint: "not-a-point", choice: {}, source: "observed" }],
        unannotatable: [{ decisionPoint: "scoring-weights" }], // empty reason — invalid
        annotatedBy: "x",
        annotatedAt: 1,
      },
    };
    const report = computeReplayCoverage([record]);
    expect(report.warnings.length).toBe(2);
    expect(report.records[0].status).toBe("unannotatable");
    expect(report.records[0].unannotatable).toHaveLength(5);
  });
});

describe("runCoverageCli", () => {
  let tmpDir: string;

  it("prints the five keys as JSON for a file argument", () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-cov-"));
    const file = path.join(tmpDir, "history.json");
    fs.writeFileSync(file, JSON.stringify([legacyRecord("a")]), "utf-8");

    let out = "";
    const code = runCoverageCli(["node", "coverage-cli.js", file], (chunk) => {
      out += chunk;
    });

    expect(code).toBe(0);
    const parsed = JSON.parse(out) as Record<string, unknown>;
    for (const key of REQUIRED_KEYS) {
      expect(parsed).toHaveProperty(key);
    }
    expect(parsed).toMatchObject({ total: 1, annotatable: 1, annotated: 0, unannotatable: 1, coverage: 0 });
  });

  it("reports an error payload (exit 1) for unreadable JSON, without throwing", () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-cov-bad-"));
    const file = path.join(tmpDir, "broken.json");
    fs.writeFileSync(file, "{not json", "utf-8");

    let out = "";
    const code = runCoverageCli(["node", "coverage-cli.js", file], (chunk) => {
      out += chunk;
    });
    expect(code).toBe(1);
    expect(JSON.parse(out)).toHaveProperty("error");
  });
});
