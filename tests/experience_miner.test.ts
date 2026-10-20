/**
 * S2 batch 2 — run-ledger adapter + four-layer experience miner.
 *
 * T-MERGE is covered here at the card level; persistence/verify/loop live in
 * experience_persistence.test.ts.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { adaptRunLedgerEntry } from "../src/evolution/run_ledger_adapter.js";
import {
  classifyFailureLayer,
  classifyFailureSignature,
  mineExperienceCards,
  parseActor,
  EXPERIENCE_LAYER_ACTIVATION,
} from "../src/evolution/experience_miner.js";
import { PatternLibrary } from "../src/evolution/pattern_library.js";
import type { ExecutionTrajectory, OriginRunRef } from "../src/evolution/types.js";

function origin(runId = "run-a"): OriginRunRef {
  return {
    runId,
    ledgerRef: `.devclaw/rsi-measure-runs.json#${runId}`,
    capturedAt: 1_000,
  };
}

function trajectory(over: Partial<ExecutionTrajectory> = {}): ExecutionTrajectory {
  return {
    id: "traj-a",
    project: "claw-rsi",
    session: "s1",
    stdout: [],
    files: {},
    errors: [],
    config: {},
    timestamp: 1_000,
    ...over,
  };
}

function ledgerEntry(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    runId: "run-a",
    ledgerRef: ".devclaw/rsi-measure-runs.json#run-a",
    capturedAt: 1_000,
    project: "claw-rsi",
    session: "s1",
    stdout: ["observe: ok"],
    files: { "src/a.ts": "export {}" },
    errors: [],
    config: { dryRun: false },
    timestamp: 1_000,
    ...over,
  };
}

describe("S2 — run ledger adapter", () => {
  it("adapts an entry carrying a full trajectory", () => {
    const adapted = adaptRunLedgerEntry(ledgerEntry());
    expect(adapted).not.toBeNull();
    expect(adapted!.trajectory.id).toBe("run-a");
    expect(adapted!.trajectory.project).toBe("claw-rsi");
    expect(adapted!.origin).toEqual({
      runId: "run-a",
      ledgerRef: ".devclaw/rsi-measure-runs.json#run-a",
      capturedAt: 1_000,
    });
  });

  it("metadata-only entries do NOT enter the loop (no fabricated trajectory)", () => {
    const metadataOnly = {
      runId: "run-meta",
      ledgerRef: "pipeline-state.json",
      currentStage: "CYCLE",
      status: "completed",
    };
    expect(adaptRunLedgerEntry(metadataOnly)).toBeNull();
  });

  it("malformed trajectory fields are rejected", () => {
    expect(adaptRunLedgerEntry(ledgerEntry({ errors: [{ error: "x" }] }))).toBeNull();
    expect(adaptRunLedgerEntry(ledgerEntry({ stdout: "not-an-array" }))).toBeNull();
    expect(adaptRunLedgerEntry(ledgerEntry({ runId: "" }))).toBeNull();
  });
});

describe("S2 — four-layer miner", () => {
  it("classifies the four Life-Harness layers", () => {
    expect(classifyFailureLayer("unknown tool 'deploy'")).toBe("contract");
    expect(classifyFailureLayer("tool call missing required parameter 'id'")).toBe("action");
    expect(classifyFailureLayer("no known procedure for target")).toBe("skill");
    expect(classifyFailureLayer("budget exhausted at step 48")).toBe("trajectory");
    expect(classifyFailureLayer("all good")).toBeNull();
  });

  it("classifies devclaw substage failures as trajectory and parses the actor", () => {
    expect(classifyFailureLayer("substage acceptance failed")).toBe("trajectory");
    expect(classifyFailureSignature("substage acceptance failed")?.id).toBe(
      "devclaw-substage-failed",
    );
    expect(classifyFailureLayer("substage completed")).toBeNull();
    expect(classifyFailureLayer("stage RELEASE: completed")).toBeNull();
    expect(parseActor("stage=TEST actor=TestAgent (Edith) taskRef=inbox/x.md")).toBe(
      "TestAgent (Edith)",
    );
    expect(parseActor("tool=deploy-runner allowed=measure")).toBeNull();
  });

  it("records actors on a devclaw substage card (real shape, unverified)", () => {
    const cards = mineExperienceCards(
      trajectory({
        errors: [
          {
            error: "substage acceptance failed",
            context: "stage=TEST actor=TestAgent (Edith) taskRef=inbox/a.md",
          },
          {
            error: "substage acceptance failed",
            context: "stage=TEST actor=TestAgent (Edith) taskRef=inbox/b.md",
          },
        ],
      }),
      origin("run-devclaw"),
    );

    expect(cards).toHaveLength(1);
    const card = cards[0];
    expect(card.failureLayer).toBe("trajectory");
    expect(card.frequency).toBe(2);
    expect(card.actors).toEqual(["TestAgent (Edith)"]);
    expect(card.source).toBe("experience-miner:trajectory:devclaw-substage-failed");
    expect(card.verification).toBe("unverified");
    expect(card.verificationEvidence).toBeUndefined();
  });

  it("emits one card per observed layer with provenance and NO evidence", () => {
    const cards = mineExperienceCards(
      trajectory({
        errors: [
          { error: "unknown tool 'deploy'", context: "tool=deploy" },
          { error: "missing required parameter 'id'", context: "tool=dispatch" },
          { error: "no known procedure for target", context: "skills=empty" },
          { error: "budget exhausted", context: "steps=48" },
        ],
      }),
      origin(),
    );

    expect(cards.map((card) => card.failureLayer)).toEqual([
      "contract",
      "skill",
      "action",
      "trajectory",
    ]);
    for (const card of cards) {
      expect(card.originRuns).toEqual([origin()]);
      expect(card.verification).toBe("unverified");
      expect(card.verificationEvidence).toBeUndefined();
      expect(card.supportingEvidence).toBeUndefined();
      expect(card.activationTiming).toBe(EXPERIENCE_LAYER_ACTIVATION[card.failureLayer!]);
    }
    // Deterministic signatures are strong; heuristic layers are weaker.
    expect(cards.find((c) => c.failureLayer === "contract")!.confidence).toBe(0.9);
    expect(cards.find((c) => c.failureLayer === "action")!.confidence).toBe(0.9);
    expect(cards.find((c) => c.failureLayer === "skill")!.confidence).toBe(0.6);
    expect(cards.find((c) => c.failureLayer === "trajectory")!.confidence).toBe(0.6);
  });

  it("stdout-only hints get lower confidence; no match emits no card", () => {
    const cards = mineExperienceCards(
      trajectory({ stdout: ["propose: unknown tool 'x'", "budget exhausted"] }),
      origin(),
    );
    expect(cards.find((c) => c.failureLayer === "contract")!.confidence).toBe(0.6);
    expect(cards.find((c) => c.failureLayer === "trajectory")!.confidence).toBe(0.3);
    expect(mineExperienceCards(trajectory({ stdout: ["all good"] }), origin())).toEqual([]);
  });

  it("end-to-end: a devclaw execution-log fixture adapts and yields one trajectory card", () => {
    const adapted = adaptRunLedgerEntry({
      runId: "v10.2.3",
      ledgerRef: "devclaw:.devclaw/execution-logs/v10.2.3.json",
      project: "devclaw",
      session: "v10.2.3",
      capturedAt: 1_000,
      stdout: ["stage TEST: completed"],
      files: { "inbox/inbox-results/a.md": "trajectory-ref" },
      errors: [
        {
          error: "substage acceptance failed",
          context: "stage=TEST actor=TestAgent (Edith) taskRef=inbox/a.md",
        },
        {
          error: "substage acceptance failed",
          context: "stage=TEST actor=TestAgent (Edith) taskRef=inbox/b.md",
        },
      ],
      config: { pipelineId: "devclaw-v10.2.3", source: "trajectory" },
    });
    expect(adapted).not.toBeNull();
    const cards = mineExperienceCards(adapted!.trajectory, adapted!.origin);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      failureLayer: "trajectory",
      frequency: 2,
      actors: ["TestAgent (Edith)"],
      verification: "unverified",
    });
  });

  it("two runs with the same signature merge: frequency and originRuns union", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "s2-miner-"));
    const storePath = path.join(dir, "rsi-patterns.json");
    const library = new PatternLibrary({ storagePath: storePath });

    const runA = mineExperienceCards(
      trajectory({ errors: [{ error: "unknown tool 'x'", context: "c" }] }),
      origin("run-a"),
    );
    library.ingestCards(runA);
    const runB = mineExperienceCards(
      trajectory({ errors: [{ error: "unknown tool 'y'", context: "c" }] }),
      origin("run-b"),
    );
    library.ingestCards(runB);

    const contract = library.getAll().filter((card) => card.failureLayer === "contract");
    expect(contract).toHaveLength(1);
    expect(contract[0].frequency).toBe(2);
    expect(contract[0].originRuns?.map((ref) => ref.runId).sort()).toEqual(["run-a", "run-b"]);
    expect(contract[0].verification).toBe("unverified");

    fs.rmSync(dir, { recursive: true, force: true });
  });
});
