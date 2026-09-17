/**
 * claw-rsi v6.0.0-beta.1 — legacy compatibility tests (design §3.2/§3.3;
 * review C-2 runtime layer + C-3 read-only proof; acceptance 1).
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { createHash } from "crypto";
import { HistoryStore } from "../../src/history-store.js";
import { computeReplayCoverage } from "../../src/replay/coverage.js";
import { runCoverageCli } from "../../src/replay/coverage-cli.js";

const FIXTURE = path.resolve(__dirname, "../fixtures/replay-history-legacy.json");

function sha256(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

describe("legacy history compatibility (v5.3.0 fixture)", () => {
  let tmpDir: string;
  let tmpFile: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-compat-"));
    tmpFile = path.join(tmpDir, "rsi-history.json");
    fs.copyFileSync(FIXTURE, tmpFile);
  });

  afterEach(() => {
    try {
      fs.rmSync(tmpDir, { recursive: true });
    } catch {
      // best-effort cleanup
    }
  });

  it("fixture loads byte-identically (digest-level, acceptance 1)", () => {
    const store = new HistoryStore(tmpFile);
    const reloaded = JSON.stringify(store.getAll(), null, 2);
    expect(reloaded).toBe(fs.readFileSync(FIXTURE, "utf-8"));
    expect(fs.existsSync(FIXTURE)).toBe(true);
  });

  it("additive runtime guard: the field face is exactly [11 legacy fields + trajectory]", () => {
    const store = new HistoryStore(tmpFile);
    const records = store.getAll() as Array<Record<string, unknown>>;
    expect(records).toHaveLength(3);
    const allowed = new Set([
      "proposalId", "title", "targetModule", "action", "risk", "finalStatus", "effect",
      "addedToQueueAt", "appliedAt", "verifiedAt", "recordedAt", "trajectory",
    ]);
    for (const record of records) {
      for (const key of Object.keys(record)) {
        expect(allowed.has(key)).toBe(true);
      }
      expect(record.trajectory).toBeUndefined(); // legacy records are "unannotated", not errored
      expect(typeof record.proposalId).toBe("string");
      expect(record.appliedAt === null || typeof record.appliedAt === "number").toBe(true);
    }
  });

  it("reading via HistoryStore never rewrites the file (C-3)", () => {
    const before = { sha: sha256(fs.readFileSync(tmpFile)), mtime: fs.statSync(tmpFile).mtimeMs };
    new HistoryStore(tmpFile).getAll();
    computeReplayCoverage(new HistoryStore(tmpFile).getAll());

    const after = { sha: sha256(fs.readFileSync(tmpFile)), mtime: fs.statSync(tmpFile).mtimeMs };
    expect(after).toEqual(before);
  });

  it("running the coverage CLI leaves the file byte- and mtime-identical (C-3)", () => {
    const before = { sha: sha256(fs.readFileSync(tmpFile)), mtime: fs.statSync(tmpFile).mtimeMs };

    let out = "";
    const code = runCoverageCli(["node", "coverage-cli.js", tmpFile], (chunk) => {
      out += chunk;
    });
    expect(code).toBe(0);

    const after = { sha: sha256(fs.readFileSync(tmpFile)), mtime: fs.statSync(tmpFile).mtimeMs };
    expect(after).toEqual(before);

    const report = JSON.parse(out) as Record<string, unknown>;
    expect(report).toMatchObject({ total: 3, annotatable: 3, annotated: 0, unannotatable: 3, coverage: 0 });
  });

  it("a new record written with a trajectory persists and reloads intact", () => {
    const store = new HistoryStore(tmpFile);
    store.record({
      proposalId: "p-new",
      title: "New proposal",
      targetModule: "mem",
      action: "tune",
      risk: "low",
      finalStatus: "applied",
      effect: null,
      addedToQueueAt: 1,
      appliedAt: null,
      verifiedAt: null,
      recordedAt: 1,
      trajectory: {
        annotations: [
          {
            decisionPoint: "batch-parallelism",
            choice: { decisionPoint: "batch-parallelism", concurrentBatches: 1 },
            source: "observed",
            evidence: "loop snapshot",
          },
        ],
        unannotatable: [],
        annotatedBy: "loop/1.0.0",
        annotatedAt: 2,
      },
    });

    const reloaded = new HistoryStore(tmpFile).get("p-new");
    expect(reloaded?.trajectory?.annotations[0].decisionPoint).toBe("batch-parallelism");
  });
});
