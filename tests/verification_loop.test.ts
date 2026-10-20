// claw-rsi v0.11 — library integration: recordVerification, manual lane,
// stats split, decay sweep, scenarioKey carry/guard, projection rebuild.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import {
  PatternLibrary,
  PatternMerger,
  loadVerificationEvents,
  mineExperienceCards,
} from "../src/index";
import type { MinedPattern } from "../src/index";

const KEY = "action:test-signature";
const DAY = 24 * 60 * 60 * 1000;
const T = 1_000_000;

let tmpDir: string;
let storePath: string;
let ledgerPath: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-verify-loop-"));
  storePath = path.join(tmpDir, "rsi-patterns.json");
  ledgerPath = path.join(tmpDir, "rsi-verification-events.jsonl");
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function library(): PatternLibrary {
  return new PatternLibrary({ storagePath: storePath, verificationLedgerPath: ledgerPath });
}

function card(over: Partial<MinedPattern> = {}): MinedPattern {
  return {
    id: "card-1",
    type: "action",
    content: "action realization failure: tool call missing required parameter",
    source: "experience-miner:action:test-signature",
    frequency: 1,
    confidence: 0.9,
    firstSeen: T,
    lastSeen: T,
    failureLayer: "action",
    scenarioKey: KEY,
    verification: "unverified",
    ...over,
  };
}

function recordRuns(
  lib: PatternLibrary,
  runs: Array<{ runId: string; outcome: "success" | "failure"; adviceApplied?: boolean }>,
  base = T,
): void {
  runs.forEach((run, index) => {
    lib.recordVerification({
      scenarioKey: KEY,
      runId: run.runId,
      pipelineId: `pipeline-${index % 2}`,
      actor: `actor-${index % 2}`,
      outcome: run.outcome,
      adviceApplied: run.adviceApplied ?? true,
      observedAt: base + index * 1_000,
      now: base + index * 1_000,
    });
  });
}

describe("PatternLibrary — verification loop", () => {
  it("new cards stay unverified; the existing two-card shape does not promote itself", () => {
    const lib = library();
    lib.ingestCards([
      card(),
      card({ id: "card-2", scenarioKey: "trajectory:devclaw-substage-failed", type: "trajectory", failureLayer: "trajectory" }),
    ]);
    expect(lib.getAll().map((entry) => entry.verification)).toEqual(["unverified", "unverified"]);
    expect(lib.verificationStats()).toMatchObject({
      total: 2,
      verified: 0,
      unverified: 2,
      verifiedAuto: 0,
      verifiedManual: 0,
      rate: 0,
      policyVersion: 1,
    });
  });

  it("3 runs / 2 successes promotes and reports verifiedAuto", () => {
    const lib = library();
    lib.ingestCards([card()]);
    recordRuns(lib, [
      { runId: "r1", outcome: "success" },
      { runId: "r2", outcome: "success" },
      { runId: "r3", outcome: "failure" },
    ]);

    const stored = lib.getAll()[0];
    expect(stored.verification).toBe("verified");
    expect(stored.verificationRecord).toMatchObject({
      status: "verified",
      countedRuns: 3,
      successCount: 2,
      failureCount: 1,
      lastLifecycleKind: "promotion",
    });
    expect(lib.verificationStats()).toMatchObject({
      total: 1,
      verified: 1,
      verifiedAuto: 1,
      verifiedManual: 0,
      rate: 1,
    });
    expect(lib.promotable()).toHaveLength(1);
  });

  it("adviceApplied=false failures never build a streak or demote", () => {
    const lib = library();
    lib.ingestCards([card()]);
    recordRuns(lib, [
      { runId: "r1", outcome: "success" },
      { runId: "r2", outcome: "success" },
      { runId: "r3", outcome: "failure" },
    ]);
    expect(lib.getAll()[0].verification).toBe("verified");

    recordRuns(
      lib,
      [
        { runId: "r4", outcome: "failure", adviceApplied: false },
        { runId: "r5", outcome: "failure", adviceApplied: false },
      ],
      T + 10_000,
    );
    const stored = lib.getAll()[0];
    expect(stored.verification).toBe("verified");
    // The counted history already ends in one failure; the two unknown events
    // must not extend it to 2 (which would demote the card).
    expect(stored.verificationRecord?.failureStreak).toBe(1);
    expect(stored.verificationRecord?.countedRuns).toBe(3);
  });

  it("manual verification is a labelled lifecycle event and stats split it out", () => {
    const lib = library();
    lib.ingestCards([
      card(),
      card({
        id: "card-2",
        scenarioKey: "trajectory:devclaw-substage-failed",
        type: "trajectory",
        failureLayer: "trajectory",
      }),
    ]);
    recordRuns(lib, [
      { runId: "r1", outcome: "success" },
      { runId: "r2", outcome: "success" },
      { runId: "r3", outcome: "failure" },
    ]);
    const manual = lib.getAll().find((entry) => entry.scenarioKey === "trajectory:devclaw-substage-failed")!;
    expect(lib.verify(manual.id, "receipt-ref").status).toBe("requires-human-confirmation");
    expect(lib.verify(manual.id, "receipt-ref", { humanConfirmed: true, now: () => T + 20_000 }).status).toBe("verified");

    const stats = lib.verificationStats();
    expect(stats).toMatchObject({
      total: 2,
      verified: 2,
      verifiedAuto: 1,
      verifiedManual: 1,
      rate: 1,
    });
    const events = loadVerificationEvents(ledgerPath);
    expect(events.some((event) => event.kind === "human-confirmation" && event.scenarioKey === manual.scenarioKey)).toBe(true);
  });

  it("decay sweep demotes a stale verified card idempotently", () => {
    const lib = library();
    lib.ingestCards([card()]);
    recordRuns(lib, [
      { runId: "r1", outcome: "success" },
      { runId: "r2", outcome: "success" },
      { runId: "r3", outcome: "failure" },
    ]);
    expect(lib.getAll()[0].verification).toBe("verified");

    const sweepAt = T + 2_000 + 90 * DAY + 1;
    expect(lib.sweepVerificationDecay(sweepAt).decayed).toHaveLength(1);
    expect(lib.getAll()[0].verification).toBe("unverified");
    expect(lib.sweepVerificationDecay(sweepAt).decayed).toHaveLength(0);
  });

  it("reload rebuilds the same projection from the ledger", () => {
    const first = library();
    first.ingestCards([card()]);
    recordRuns(first, [
      { runId: "r1", outcome: "success" },
      { runId: "r2", outcome: "success" },
      { runId: "r3", outcome: "failure" },
    ]);
    const before = first.getAll()[0].verificationRecord!;

    const reloaded = library();
    const after = reloaded.getAll()[0].verificationRecord!;
    expect(after).toEqual(before);
    expect(after.status).toBe("verified");
  });
});

describe("scenarioKey carry + merge guard", () => {
  it("miner assigns a stable scenarioKey", () => {
    const cards = mineExperienceCards(
      {
        id: "traj-1",
        project: "devclaw",
        session: "v1",
        stdout: [],
        files: {},
        errors: [{ error: "substage acceptance failed", context: "stage=TEST actor=TestAgent (Edith)" }],
        config: {},
        timestamp: T,
      },
      { runId: "v1.0.0", ledgerRef: "devclaw:test", capturedAt: T },
    );
    expect(cards).toHaveLength(1);
    expect(cards[0].scenarioKey).toBe("trajectory:devclaw-substage-failed");
  });

  it("different scenarioKeys never merge; the same key merges regardless of wording", () => {
    const merger = new PatternMerger();
    const base = card({ id: "a", scenarioKey: "action:a" });
    const different = card({ id: "b", scenarioKey: "action:b" });
    const mergedDifferent = merger.merge([base], [different]);
    expect(mergedDifferent).toHaveLength(2);

    const sameKey = card({ id: "c", scenarioKey: "action:a", content: "completely unrelated wording here" });
    const mergedSame = merger.merge([base], [sameKey]);
    expect(mergedSame).toHaveLength(1);
    expect(mergedSame[0].scenarioKey).toBe("action:a");
  });
});
