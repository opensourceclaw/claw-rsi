/**
 * claw-rsi v6.6.0 — Sandbox measure-loop: run ledger (design §6.1).
 *
 * Append-only audit ledger at `.devclaw/rsi-measure-runs.json`, shaped like the
 * calibration ledger (read-modify-append; never rewrites or drops entries). Every
 * measured OR failed cycle lands here — failures are never silently dropped, and
 * a negative effect (tests regressed) is recorded with its outcome.
 *
 * Audit five-tuple (design §6.1): who (candidateRef/authoredBy) · when (at) ·
 * which candidate (proposalId) · what command (command) · before/after numbers.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import type { BehaviorContrast } from "./contrast.js";
import type { SandboxTargetModule } from "./payload.js";

export const MEASURE_RUNS_RELPATH = path.join(".devclaw", "rsi-measure-runs.json");

export interface MeasureRunEntry {
  runId: string;
  /** ISO timestamp. */
  at: string;
  proposalId: string;
  /** Payload artifact reference (who/where it came from). */
  candidateRef: string;
  targetModule: SandboxTargetModule;
  /** The measurement command, verbatim (reproducible). */
  command: string;
  /** Baseline sha the worktree was cut from. */
  worktreeSha: string;
  before: Record<string, number> | null;
  after: Record<string, number> | null;
  delta: Record<string, number> | null;
  effect: "improved" | "neutral" | "regressed" | null;
  /** `sandbox-measured:<runId> worktree <sha>, not merged` (design §5.4). */
  provenance: string;
  /**
   * probe-contrast P1 (additive): the named reference + candidate paired behavior
   * contrast. Present only for a `measured` entry (a failed pair has no both sides).
   */
  contrast?: BehaviorContrast;
  outcome: "measured" | "failed";
  /** Present when `outcome: "failed"` (incl. breaker/budget alarms). */
  error?: string;
  wallClockMs: number;
}

function ledgerPath(workspace: string): string {
  return path.join(workspace, MEASURE_RUNS_RELPATH);
}

/** Read the ledger (oldest → newest). Absent/unreadable ⇒ [] (no fabrication). */
export function loadMeasureRuns(workspace: string = process.cwd()): MeasureRunEntry[] {
  try {
    const file = ledgerPath(workspace);
    if (!fs.existsSync(file)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf-8"));
    return Array.isArray(parsed) ? (parsed as MeasureRunEntry[]) : [];
  } catch {
    return [];
  }
}

/** Append one entry — never rewrites or drops prior entries (append-only). */
export function appendMeasureRun(entry: MeasureRunEntry, workspace: string = process.cwd()): void {
  const file = ledgerPath(workspace);
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const records = loadMeasureRuns(workspace);
  records.push(entry);
  fs.writeFileSync(file, `${JSON.stringify(records, null, 2)}\n`, "utf-8");
}
