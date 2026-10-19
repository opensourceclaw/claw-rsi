/**
 * S4-M3 — additive environment annotation on the cycle evidence record.
 * Absent by default (byte-identical exports); fields without a source omitted.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { buildCycleRecord, type EnvironmentAnnotation } from "../src/interop/cycle-evidence.js";
import type { RSICycleResult } from "../src/rsi_loop.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "m3-annot-"));
}

const cycle: RSICycleResult = {
  success: true,
  stageFailed: null,
  snapshot: null,
  analysis: null,
  proposals: [],
  applied: [],
  rejected: [],
  evolve: null,
  message: "test",
};

describe("S4-M3 — environment annotation", () => {
  it("is absent by default (byte-identical for existing consumers)", () => {
    const workspace = tmp();
    const record = buildCycleRecord({
      workspace,
      cycle,
      stamp: "m3-a",
      window: { from: 0, to: 1 },
    });
    expect("environment" in record).toBe(false);
    expect(JSON.stringify(record).includes('"environment"')).toBe(false);
    fs.rmSync(workspace, { recursive: true, force: true });
  });

  it("attaches the annotation when supplied", () => {
    const workspace = tmp();
    const annotation: EnvironmentAnnotation = {
      environment: "workspace",
      profileRef: "default@1.0.0",
      regime: "coding/typescript",
      revealAt: 123,
    };
    const record = buildCycleRecord({
      workspace,
      cycle,
      stamp: "m3-b",
      window: { from: 0, to: 1 },
      environmentAnnotation: annotation,
    });
    expect(record.environment).toEqual(annotation);
    fs.rmSync(workspace, { recursive: true, force: true });
  });

  it("omits regime/revealAt when the source has no value", () => {
    const workspace = tmp();
    const record = buildCycleRecord({
      workspace,
      cycle,
      stamp: "m3-c",
      window: { from: 0, to: 1 },
      environmentAnnotation: { environment: "workspace", profileRef: "default@1.0.0" },
    });
    expect(record.environment).toEqual({
      environment: "workspace",
      profileRef: "default@1.0.0",
    });
    expect("regime" in (record.environment ?? {})).toBe(false);
    expect("revealAt" in (record.environment ?? {})).toBe(false);
    fs.rmSync(workspace, { recursive: true, force: true });
  });
});
