/**
 * claw-rsi v6.5.0 — calibration ledger (`.devclaw/rsi-calibration.json`).
 *
 * APPEND-ONLY record of δ calibration runs (ruling R5). Shaped like
 * `rsi-history.json` (a JSON array). The noiseFloor wake-up reads it back; the
 * ledger never mutates or deletes prior records — a later T3 re-calibration ADDS
 * a new record and leaves the old `calibrationSource` label intact (ruling R1).
 *
 * Three-tier δ honesty (ruling R1): `observed` (the only true source, clears
 * `deltaCalibrated`) > `resample-model` (an allowed transition estimate — may
 * improve the runtime value but keeps `degraded:true`) > DESIGN (0.02 fallback).
 *
 * The ONLY impure part of the harness: reads the history + cost ledger and
 * writes the calibration ledger. Strictly read-only over history (GAI red line);
 * the calibration record is the sole write.
 *
 * design: docs/design/baseline-harness-design.md
 * rulings: inbox/inbox-design-review/friday-designreview-baselineharness-20261013.md
 */

import * as fs from "fs";
import * as path from "path";
import { loadReplayInputs } from "./evaluator-io.js";
import type { ReplayCandidate } from "./evaluator.js";
import {
  CALIBRATION_BLOCK_LENGTH_DEFAULT,
  CALIBRATION_MIN_SAMPLES,
  CALIBRATION_N_DEFAULT,
  CALIBRATION_SEED_DEFAULT,
  calibrateReplay,
} from "./calibrator.js";
import type { CalibrationSource } from "./calibrator.js";
import type { AcceptanceCost } from "../diagnostics/budget.js";

export const CALIBRATION_RELPATH = path.join(".devclaw", "rsi-calibration.json");

/** `insufficient` is not a δ source — it records that a caliber had too few samples (ruling R6). */
export type CalibrationRecordSource = CalibrationSource | "insufficient";

export interface CalibrationRecord {
  /** Provenance (ruling R1) — self-disclosed so a consumer can decide `deltaCalibrated` semantics. */
  calibrationSource: CalibrationRecordSource;
  n: number;
  blockLength: number;
  seedSet: number;
  window: { size: number };
  /** Block-bootstrap spread (primary), null when insufficient. */
  blockSpread: number | null;
  /** Plain-bootstrap spread (sensitivity control, ruling R2), null when insufficient. */
  plainSpread: number | null;
  /** δ_calib = conservative max; null when insufficient. */
  deltaCalib: number | null;
  costCaliber: "rsi-native" | "host-tokens";
  /**
   * v6.6.0 (additive) — the score caliber the δ was measured on. Absent for the
   * resample/insufficient records (which calibrate the S′ primary-key domain);
   * sandbox-observed records carry their NATIVE caliber (e.g. `tests-passed`),
   * which never matches the primary-key domain (ruling R2 — ledgered, not
   * un-degrading).
   */
  scoreCaliber?: string;
  generatedAt: string;
}

function caliberOf(record: AcceptanceCost): "rsi-native" | "host-tokens" {
  return typeof record.tokens === "number" && Number.isFinite(record.tokens)
    ? "host-tokens"
    : "rsi-native";
}

function ledgerPath(workspace: string): string {
  return path.join(workspace, CALIBRATION_RELPATH);
}

/** Read the ledger (oldest → newest). Absent/unreadable ⇒ [] (no fabrication). */
export function loadCalibrationRecords(workspace: string = process.cwd()): CalibrationRecord[] {
  const file = ledgerPath(workspace);
  try {
    if (!fs.existsSync(file)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf-8"));
    return Array.isArray(parsed) ? (parsed as CalibrationRecord[]) : [];
  } catch {
    return [];
  }
}

/** Append one record — never rewrites or drops prior entries (append-only, ruling R5). */
export function appendCalibrationRecord(
  record: CalibrationRecord,
  workspace: string = process.cwd(),
): void {
  const file = ledgerPath(workspace);
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const records = loadCalibrationRecords(workspace);
  records.push(record);
  fs.writeFileSync(file, JSON.stringify(records, null, 2), "utf-8");
}

export interface ResolvedCalibration {
  delta: number;
  source: CalibrationSource;
}

/**
 * Resolve the δ runtime value for a caliber from the ledger (ruling R5 — the
 * noiseFloor wake-up reads the file). Returns the latest usable record for the
 * caliber; a latest `insufficient` record (or no record) ⇒ null (keep DESIGN +
 * degraded).
 */
export function resolveCalibrationDelta(
  costCaliber: "rsi-native" | "host-tokens" | null,
  workspace: string = process.cwd(),
  expectedScoreCaliber?: string,
): ResolvedCalibration | null {
  if (costCaliber === null) return null;
  const records = loadCalibrationRecords(workspace);
  for (let i = records.length - 1; i >= 0; i--) {
    const record = records[i];
    if (record.costCaliber !== costCaliber) continue;
    // v6.6.0 (ruling R2): a record carrying a score caliber is only resolvable
    // when the caller asks for that exact caliber — a sandbox-native caliber
    // (e.g. `tests-passed`) is therefore ledgered but never un-degrades the S′
    // primary-key domain. Records without a score caliber (resample/legacy) are
    // unaffected.
    if (record.scoreCaliber !== undefined && record.scoreCaliber !== expectedScoreCaliber) continue;
    if (
      record.deltaCalib === null ||
      (record.calibrationSource !== "observed" && record.calibrationSource !== "resample-model")
    ) {
      return null; // latest for this caliber is insufficient ⇒ DESIGN fallback
    }
    return { delta: record.deltaCalib, source: record.calibrationSource };
  }
  return null;
}

export interface RunCalibrationOptions {
  workspace?: string;
  candidates?: readonly ReplayCandidate[];
  n?: number;
  blockLength?: number;
  seed?: number;
  betas?: { cost?: number; throughput?: number };
  /** Inject the clock (tests). Default `() => new Date()`. */
  now?: () => Date;
  /** Persist to the ledger (default true). */
  persist?: boolean;
}

export interface RunCalibrationResult {
  records: CalibrationRecord[];
  sources: { historyFile: string; costFile: string; historyPresent: boolean };
}

/**
 * Run the calibration protocol over the workspace history and (by default)
 * append the per-caliber records to the ledger (design §2.5, rulings R5/R6).
 * Two calibers are calibrated independently — host-tokens and rsi-native are
 * never mixed; a caliber below the sample floor is recorded `insufficient`.
 */
export function runCalibration(opts: RunCalibrationOptions = {}): RunCalibrationResult {
  const workspace = opts.workspace ?? process.cwd();
  const inputs = loadReplayInputs({ workspace });
  const candidates = opts.candidates ?? [{ candidateId: "current" }];
  const generatedAt = (opts.now ?? (() => new Date()))().toISOString();
  const n = opts.n ?? CALIBRATION_N_DEFAULT;
  const blockLength = opts.blockLength ?? CALIBRATION_BLOCK_LENGTH_DEFAULT;
  const seed = opts.seed ?? CALIBRATION_SEED_DEFAULT;

  const records: CalibrationRecord[] = [];
  for (const caliber of ["rsi-native", "host-tokens"] as const) {
    const costSubset = inputs.costRecords.filter((record) => caliberOf(record) === caliber);
    const sufficient =
      inputs.records.length >= CALIBRATION_MIN_SAMPLES &&
      costSubset.length >= CALIBRATION_MIN_SAMPLES;

    if (!sufficient) {
      records.push({
        calibrationSource: "insufficient",
        n,
        blockLength,
        seedSet: seed,
        window: { size: inputs.records.length },
        blockSpread: null,
        plainSpread: null,
        deltaCalib: null,
        costCaliber: caliber,
        generatedAt,
      });
      continue;
    }

    const result = calibrateReplay({
      records: inputs.records,
      costRecords: costSubset,
      candidates,
      n,
      blockLength,
      seed,
      betas: opts.betas,
    });
    records.push({
      calibrationSource: result.calibrationSource,
      n: result.n,
      blockLength: result.blockLength,
      seedSet: result.seedSet,
      window: result.window,
      blockSpread: result.blockSpread.spread,
      plainSpread: result.plainSpread.spread,
      deltaCalib: result.deltaCalib,
      costCaliber: caliber,
      generatedAt,
    });
  }

  if (opts.persist !== false) {
    for (const record of records) appendCalibrationRecord(record, workspace);
  }

  return { records, sources: inputs.sources };
}
