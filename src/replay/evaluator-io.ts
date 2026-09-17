/**
 * claw-rsi v6.0.0-beta.2 — Replay evaluator I/O face (design §7).
 *
 * The ONLY impure part of the evaluator: reads the fixed-history file and the
 * acceptance-cost ledger. Strictly READ-ONLY — zero writes (the zero-execution
 * cost proof spies on the fs write face). Cost loading reuses budget.ts's
 * `loadAcceptanceCosts` (damaged lines skipped, missing file → []): one
 * cost-face reader in the repo, no duplicated parsing.
 */

import * as fs from "fs";
import * as path from "path";
import { ACCEPTANCE_COST_RELPATH, loadAcceptanceCosts } from "../diagnostics/budget.js";
import type { AcceptanceCost } from "../diagnostics/budget.js";

export const HISTORY_RELPATH = path.join(".devclaw", "rsi-history.json");

export interface ReplayInputOptions {
  /** Workspace root holding `.devclaw/`; defaults to process.cwd(). */
  workspace?: string;
  /** Override the history file path (the cost ledger stays workspace-scoped). */
  historyFile?: string;
}

export interface ReplayInputs {
  /** Raw parsed history records (unknown on purpose — the evaluator validates) or [] when absent/unreadable. */
  records: unknown[];
  /** Typed acceptance-cost records (budget.ts face); [] when absent. */
  costRecords: AcceptanceCost[];
  sources: { historyFile: string; costFile: string; historyPresent: boolean };
}

export function loadReplayInputs(opts: ReplayInputOptions = {}): ReplayInputs {
  const workspace = opts.workspace ?? process.cwd();
  const historyFile = opts.historyFile ?? path.join(workspace, HISTORY_RELPATH);

  let records: unknown[] = [];
  const historyPresent = fs.existsSync(historyFile);
  if (historyPresent) {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(historyFile, "utf-8"));
      if (Array.isArray(parsed)) records = parsed;
    } catch {
      // unreadable history: absent face (the evaluator reports the data gap)
    }
  }

  return {
    records,
    costRecords: loadAcceptanceCosts(workspace),
    sources: {
      historyFile,
      costFile: path.join(workspace, ACCEPTANCE_COST_RELPATH),
      historyPresent,
    },
  };
}
