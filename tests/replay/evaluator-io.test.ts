/**
 * claw-rsi v6.0.0-beta.2 — evaluator I/O face tests (design §7).
 * Read-only loading, absent faces, damaged cost lines, byte-level immutability.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { createHash } from "crypto";
import { HISTORY_RELPATH, loadReplayInputs } from "../../src/replay/evaluator-io.js";

function sha256(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

describe("loadReplayInputs", () => {
  let workspace: string;

  beforeEach(() => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-evalio-"));
  });

  afterEach(() => {
    try {
      fs.rmSync(workspace, { recursive: true });
    } catch {
      // best-effort cleanup
    }
  });

  function writeHistory(records: unknown[]): void {
    fs.mkdirSync(path.join(workspace, ".devclaw"), { recursive: true });
    fs.writeFileSync(path.join(workspace, HISTORY_RELPATH), JSON.stringify(records, null, 2), "utf-8");
  }

  function writeCosts(lines: string[]): void {
    fs.mkdirSync(path.join(workspace, ".devclaw"), { recursive: true });
    fs.writeFileSync(path.join(workspace, ".devclaw", "rsi-acceptance-costs.jsonl"), `${lines.join("\n")}\n`, "utf-8");
  }

  it("loads history records and typed cost records from a workspace", () => {
    writeHistory([{ proposalId: "a", recordedAt: 1, effect: null }]);
    writeCosts([JSON.stringify({ cardId: "c1", cycles: 2, attempts: 3, recordedAt: "2026-09-17T00:00:00.000Z" })]);

    const inputs = loadReplayInputs({ workspace });

    expect(inputs.records).toHaveLength(1);
    expect(inputs.costRecords).toEqual([
      { cardId: "c1", cycles: 2, attempts: 3, recordedAt: "2026-09-17T00:00:00.000Z" },
    ]);
    expect(inputs.sources.historyPresent).toBe(true);
  });

  it("absent workspace faces degrade to empty arrays (not errors)", () => {
    const inputs = loadReplayInputs({ workspace });
    expect(inputs.records).toEqual([]);
    expect(inputs.costRecords).toEqual([]);
    expect(inputs.sources.historyPresent).toBe(false);
  });

  it("unreadable history JSON degrades to an empty records face", () => {
    fs.mkdirSync(path.join(workspace, ".devclaw"), { recursive: true });
    fs.writeFileSync(path.join(workspace, HISTORY_RELPATH), "{not json", "utf-8");
    const inputs = loadReplayInputs({ workspace });
    expect(inputs.records).toEqual([]);
  });

  it("damaged cost lines are skipped (budget.ts semantics), valid lines survive", () => {
    writeCosts([
      JSON.stringify({ cardId: "ok", cycles: 1, attempts: 1, recordedAt: "2026-09-17T00:00:00.000Z" }),
      "{damaged",
      JSON.stringify({ cardId: "", cycles: 1, attempts: 1, recordedAt: "x" }),
    ]);
    const inputs = loadReplayInputs({ workspace });
    expect(inputs.costRecords).toHaveLength(1);
    expect(inputs.costRecords[0].cardId).toBe("ok");
  });

  it("loading is strictly read-only: sha256 + mtime unchanged", () => {
    writeHistory([{ proposalId: "a", recordedAt: 1, effect: null }]);
    writeCosts([JSON.stringify({ cardId: "c1", cycles: 1, attempts: 0, recordedAt: "2026-09-17T00:00:00.000Z" })]);

    const historyPath = path.join(workspace, HISTORY_RELPATH);
    const costPath = path.join(workspace, ".devclaw", "rsi-acceptance-costs.jsonl");
    const before = {
      history: { sha: sha256(fs.readFileSync(historyPath)), mtime: fs.statSync(historyPath).mtimeMs },
      cost: { sha: sha256(fs.readFileSync(costPath)), mtime: fs.statSync(costPath).mtimeMs },
    };

    loadReplayInputs({ workspace });

    expect({ sha: sha256(fs.readFileSync(historyPath)), mtime: fs.statSync(historyPath).mtimeMs }).toEqual(before.history);
    expect({ sha: sha256(fs.readFileSync(costPath)), mtime: fs.statSync(costPath).mtimeMs }).toEqual(before.cost);
  });
});
