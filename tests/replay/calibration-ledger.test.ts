/**
 * claw-rsi v6.5.0 — calibration ledger tests (.devclaw/rsi-calibration.json).
 * Covers: append-only semantics, read-back, caliber resolution (observed /
 * resample-model / insufficient / absent), and runCalibration end-to-end
 * (sample floor ⇒ insufficient; sufficient ⇒ resample-model; reproducible).
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  CALIBRATION_RELPATH,
  appendCalibrationRecord,
  loadCalibrationRecords,
  resolveCalibrationDelta,
  runCalibration,
} from "../../src/replay/calibration-ledger.js";
import type { CalibrationRecord } from "../../src/replay/calibration-ledger.js";

let workspace: string;

beforeEach(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-cal-"));
});

afterEach(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

function rec(overrides: Partial<CalibrationRecord> = {}): CalibrationRecord {
  return {
    calibrationSource: "resample-model",
    n: 1000,
    blockLength: 5,
    seedSet: 1,
    window: { size: 40 },
    blockSpread: 0.03,
    plainSpread: 0.02,
    deltaCalib: 0.03,
    costCaliber: "rsi-native",
    generatedAt: "2026-10-13T00:00:00.000Z",
    ...overrides,
  };
}

describe("ledger — append-only", () => {
  it("absent ledger reads as []", () => {
    expect(loadCalibrationRecords(workspace)).toEqual([]);
  });

  it("appending never mutates or drops prior records", () => {
    appendCalibrationRecord(rec({ deltaCalib: 0.01 }), workspace);
    appendCalibrationRecord(rec({ deltaCalib: 0.02 }), workspace);
    const records = loadCalibrationRecords(workspace);
    expect(records).toHaveLength(2);
    expect(records[0].deltaCalib).toBe(0.01);
    expect(records[1].deltaCalib).toBe(0.02);
  });

  it("writes to .devclaw/rsi-calibration.json", () => {
    appendCalibrationRecord(rec(), workspace);
    expect(fs.existsSync(path.join(workspace, CALIBRATION_RELPATH))).toBe(true);
  });
});

describe("resolveCalibrationDelta", () => {
  it("null caliber ⇒ null (never mixed)", () => {
    appendCalibrationRecord(rec(), workspace);
    expect(resolveCalibrationDelta(null, workspace)).toBeNull();
  });

  it("no matching record ⇒ null (DESIGN fallback)", () => {
    appendCalibrationRecord(rec({ costCaliber: "host-tokens" }), workspace);
    expect(resolveCalibrationDelta("rsi-native", workspace)).toBeNull();
  });

  it("resample-model record ⇒ {delta, source:'resample-model'}", () => {
    appendCalibrationRecord(rec({ costCaliber: "rsi-native", deltaCalib: 0.037 }), workspace);
    expect(resolveCalibrationDelta("rsi-native", workspace)).toEqual({ delta: 0.037, source: "resample-model" });
  });

  it("observed record ⇒ {delta, source:'observed'}", () => {
    appendCalibrationRecord(rec({ costCaliber: "rsi-native", calibrationSource: "observed", deltaCalib: 0.011 }), workspace);
    expect(resolveCalibrationDelta("rsi-native", workspace)).toEqual({ delta: 0.011, source: "observed" });
  });

  it("latest insufficient record ⇒ null (keeps DESIGN + degraded)", () => {
    appendCalibrationRecord(rec({ deltaCalib: 0.02 }), workspace);
    appendCalibrationRecord(rec({ calibrationSource: "insufficient", deltaCalib: null, blockSpread: null, plainSpread: null }), workspace);
    expect(resolveCalibrationDelta("rsi-native", workspace)).toBeNull();
  });

  it("resolves the LATEST matching caliber", () => {
    appendCalibrationRecord(rec({ costCaliber: "rsi-native", deltaCalib: 0.01 }), workspace);
    appendCalibrationRecord(rec({ costCaliber: "host-tokens", deltaCalib: 0.99 }), workspace);
    appendCalibrationRecord(rec({ costCaliber: "rsi-native", deltaCalib: 0.05 }), workspace);
    expect(resolveCalibrationDelta("rsi-native", workspace)).toEqual({ delta: 0.05, source: "resample-model" });
  });
});

describe("runCalibration — end-to-end", () => {
  function seedWorkspace(historyCount: number, costCount: number, withTokens = false): void {
    const dir = path.join(workspace, ".devclaw");
    fs.mkdirSync(dir, { recursive: true });
    const history = Array.from({ length: historyCount }, (_, i) => ({
      proposalId: `p${i}`,
      recordedAt: i + 1,
      effect: { effect: i % 2 === 0 ? "improved" : "regressed" },
    }));
    fs.writeFileSync(path.join(dir, "rsi-history.json"), JSON.stringify(history));
    const lines = Array.from({ length: costCount }, (_, i) =>
      JSON.stringify({ cardId: `c${i}`, cycles: 3, attempts: 2, ...(withTokens ? { tokens: 50 } : {}), recordedAt: "2026-09-17T00:00:00.000Z" }),
    );
    fs.writeFileSync(path.join(dir, "rsi-acceptance-costs.jsonl"), lines.join("\n") + "\n");
  }

  it("below the sample floor ⇒ insufficient for both calibers, δ not produced", () => {
    seedWorkspace(5, 5);
    const { records } = runCalibration({ workspace, persist: false, n: 50 });
    expect(records).toHaveLength(2);
    for (const r of records) {
      expect(r.calibrationSource).toBe("insufficient");
      expect(r.deltaCalib).toBeNull();
    }
  });

  it("sufficient rsi-native samples ⇒ resample-model record; host-tokens insufficient (no tokens)", () => {
    seedWorkspace(40, 40, false);
    const { records } = runCalibration({ workspace, persist: false, n: 100 });
    const native = records.find((r) => r.costCaliber === "rsi-native")!;
    const host = records.find((r) => r.costCaliber === "host-tokens")!;
    expect(native.calibrationSource).toBe("resample-model");
    expect(native.deltaCalib).toBeGreaterThan(0);
    expect(host.calibrationSource).toBe("insufficient");
  });

  it("persist=true appends to the ledger", () => {
    seedWorkspace(40, 40, false);
    runCalibration({ workspace, n: 50 });
    expect(loadCalibrationRecords(workspace).length).toBe(2);
  });

  it("reproducible — same seedSet ⇒ identical δ", () => {
    seedWorkspace(40, 40, false);
    const a = runCalibration({ workspace, persist: false, n: 100, seed: 777 }).records.find((r) => r.costCaliber === "rsi-native")!;
    const b = runCalibration({ workspace, persist: false, n: 100, seed: 777 }).records.find((r) => r.costCaliber === "rsi-native")!;
    expect(a.deltaCalib).toBe(b.deltaCalib);
    expect(a.blockSpread).toBe(b.blockSpread);
  });
});
