/**
 * claw-rsi v6.13.0 — Mem-RSI SIM attempt ledger tests.
 *
 * Part 1 exercises the claw-rsi-side host face with an isomorphic fake sink
 * (gate discipline, ledger extra fields, immutability).
 * Part 2 runs against the REAL claw-mem MemoryManager so mem's own contract
 * (duplicate runId rejection, partition validation, backfilled-only stats) is
 * locked end-to-end without touching the claw-mem repo.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { MemoryManager, resetMemoryManager } from "claw-mem";

import { MemoryManagerSink } from "../src/error-pattern-sink.js";
import type { AttemptSink, CardStoreLike } from "../src/error-pattern-sink.js";
import {
  CARD_ATTEMPTS_RELPATH,
  recordCardAttempt,
  completeCardAttempt,
  readCardAttemptLedger,
  honestBackfillGate,
  cardAttemptsPath,
} from "../src/attempt-ledger.js";
import type { AttemptEvaluation } from "../src/attempt-ledger.js";

// ---------------------------------------------------------------------------
// Fake sink — mirrors the claw-mem v7.11 contract (duplicate runId rejected,
// second backfill rejected).
// ---------------------------------------------------------------------------

interface FakeAttempt {
  predicted: string[];
  fixed?: string[];
  missed?: string[];
  backfilled: boolean;
}

function makeFakeSink(): {
  sink: AttemptSink;
  calls: string[];
  attempts: Map<string, FakeAttempt>;
} {
  const calls: string[] = [];
  const attempts = new Map<string, FakeAttempt>();
  const key = (cardId: string, runId: string): string => `${cardId}\u0000${runId}`;

  const sink: AttemptSink = {
    recordAttempt(cardId, opts) {
      calls.push(`record:${cardId}:${opts.runId}`);
      if (attempts.has(key(cardId, opts.runId))) {
        return { ok: false, reason: `attempt already exists for runId ${opts.runId}` };
      }
      attempts.set(key(cardId, opts.runId), { predicted: opts.predictedIssueIds, backfilled: false });
      return { ok: true, cardId, runId: opts.runId, attempts: attempts.size };
    },
    backfillAttempt(cardId, runId, opts) {
      calls.push(`backfill:${cardId}:${runId}`);
      const entry = attempts.get(key(cardId, runId));
      if (entry === undefined) return { ok: false, reason: `attempt not found for runId ${runId}` };
      if (entry.backfilled) return { ok: false, reason: `attempt ${runId} is already backfilled` };
      entry.fixed = opts.fixedIds;
      entry.missed = opts.missedIds;
      entry.backfilled = true;
      return { ok: true, cardId, runId, fixed: opts.fixedIds.length, missed: opts.missedIds.length };
    },
    getAttemptStats(cardId) {
      let counted = 0;
      let predicted = 0;
      let fixed = 0;
      let missed = 0;
      for (const [entryKey, entry] of attempts) {
        if (!entryKey.startsWith(`${cardId}\u0000`)) continue;
        if (!entry.backfilled) continue;
        counted += 1;
        predicted += entry.predicted.length;
        fixed += entry.fixed?.length ?? 0;
        missed += entry.missed?.length ?? 0;
      }
      return {
        ok: true,
        cardId,
        attempts: [...attempts.keys()].filter(k => k.startsWith(`${cardId}\u0000`)).length,
        backfilled: counted,
        predicted,
        fixed,
        missed,
        fixedRate: predicted > 0 ? fixed / predicted : null,
      };
    },
  };
  return { sink, calls, attempts };
}

function evaluation(overrides: Partial<AttemptEvaluation> = {}): AttemptEvaluation {
  return {
    rounds: [
      { fixedIds: ["a"], missedIds: ["b"] },
      { fixedIds: ["a"], missedIds: ["b"] },
    ],
    baselineFlipRate: 0.1,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Part 1 — host-face discipline (fake sink)
// ---------------------------------------------------------------------------

describe("attempt-ledger host face (v6.13.0)", () => {
  let workspace: string;

  beforeEach(() => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-attempt-ledger-"));
  });

  afterEach(() => {
    fs.rmSync(workspace, { recursive: true, force: true });
  });

  it("records predicted before adoption, backfills fixed/missed after consistent evaluation", () => {
    const { sink, calls, attempts } = makeFakeSink();
    recordCardAttempt(workspace, sink, {
      cardId: "epc-1",
      runId: "run-1",
      predictedIssueIds: ["a", "b"],
      now: 100,
    });
    expect(calls).toEqual(["record:epc-1:run-1"]);
    expect(attempts.get("epc-1\u0000run-1")).toMatchObject({ predicted: ["a", "b"], backfilled: false });

    const result = completeCardAttempt(workspace, sink, {
      cardId: "epc-1",
      runId: "run-1",
      evaluation: evaluation(),
      now: 200,
    });

    expect(result.backfilled).toBe(true);
    expect(calls).toEqual(["record:epc-1:run-1", "backfill:epc-1:run-1"]);
    expect(attempts.get("epc-1\u0000run-1")).toMatchObject({
      fixed: ["a"],
      missed: ["b"],
      backfilled: true,
    });

    const merged = readCardAttemptLedger(workspace).get("epc-1\u0000run-1");
    expect(merged?.recorded).toMatchObject({ predictedIssueIds: ["a", "b"], at: 100 });
    expect(merged?.completed).toMatchObject({
      fixedIds: ["a"],
      missedIds: ["b"],
      evaluationRounds: 2,
      baselineFlipRate: 0.1,
      backfilled: true,
      at: 200,
    });
  });

  it("evaluationRounds<2 keeps the mem attempt non-backfilled (excluded from stats)", () => {
    const { sink, calls, attempts } = makeFakeSink();
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["a", "b"] });

    const result = completeCardAttempt(workspace, sink, {
      cardId: "epc-1",
      runId: "run-1",
      evaluation: evaluation({ rounds: [{ fixedIds: ["a"], missedIds: ["b"] }] }),
    });

    expect(result.backfilled).toBe(false);
    expect(result.reason).toContain("evaluationRounds<2");
    expect(calls).toEqual(["record:epc-1:run-1"]); // no backfill call
    expect(attempts.get("epc-1\u0000run-1")?.backfilled).toBe(false);
    expect(sink.getAttemptStats("epc-1")).toMatchObject({
      ok: true,
      attempts: 1,
      backfilled: 0,
      predicted: 0,
      fixedRate: null,
    });
    expect(readCardAttemptLedger(workspace).get("epc-1\u0000run-1")?.completed).toMatchObject({
      backfilled: false,
      reason: expect.stringContaining("evaluationRounds<2"),
    });
  });

  it("inconsistent rounds are treated as unstable feedback and never backfilled", () => {
    const { sink } = makeFakeSink();
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["a", "b"] });
    const result = completeCardAttempt(workspace, sink, {
      cardId: "epc-1",
      runId: "run-1",
      evaluation: evaluation({
        rounds: [
          { fixedIds: ["a"], missedIds: ["b"] },
          { fixedIds: ["b"], missedIds: ["a"] },
        ],
      }),
    });
    expect(result.backfilled).toBe(false);
    expect(result.reason).toContain("disagree");
    expect(sink.getAttemptStats("epc-1").backfilled).toBe(0);
  });

  it("missing baselineFlipRate means no honest backfill", () => {
    const { sink } = makeFakeSink();
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["a", "b"] });
    const result = completeCardAttempt(workspace, sink, {
      cardId: "epc-1",
      runId: "run-1",
      evaluation: evaluation({ baselineFlipRate: null }),
    });
    expect(result.backfilled).toBe(false);
    expect(result.reason).toContain("baselineFlipRate");
  });

  it("regressions appear in the ledger's missedIds (union) while mem keeps the strict partition", () => {
    const { sink, attempts } = makeFakeSink();
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["a", "b"] });
    const result = completeCardAttempt(workspace, sink, {
      cardId: "epc-1",
      runId: "run-1",
      evaluation: evaluation({ regressedIds: ["untargeted-1", "untargeted-2"] }),
    });

    expect(result.backfilled).toBe(true);
    // Ticket §约束②: regressions must appear in missedIds — the local ledger unions
    // them in, with regressedIds preserving their provenance.
    expect(result.record.missedIds).toEqual(["b", "untargeted-1", "untargeted-2"]);
    expect(result.record.regressedIds).toEqual(["untargeted-1", "untargeted-2"]);
    // claw-mem partition: only predicted issues may enter the mem-side missedIds.
    expect(attempts.get("epc-1\u0000run-1")).toMatchObject({ fixed: ["a"], missed: ["b"] });
  });

  it("rejects duplicate runId append-only", () => {
    const { sink } = makeFakeSink();
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["a"] });
    expect(() =>
      recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["b"] }),
    ).toThrow(/already recorded/);
  });

  it("rejects completion without a recorded prediction (no after-the-fact claims)", () => {
    const { sink } = makeFakeSink();
    expect(() =>
      completeCardAttempt(workspace, sink, { cardId: "epc-1", runId: "ghost", evaluation: evaluation() }),
    ).toThrow(/no attempt recorded/);
  });

  it("completed records are immutable (second completion rejected)", () => {
    const { sink } = makeFakeSink();
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["a", "b"] });
    completeCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", evaluation: evaluation() });
    expect(() =>
      completeCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", evaluation: evaluation() }),
    ).toThrow(/already completed/);
  });

  it("validates ids and evaluation shapes", () => {
    const { sink } = makeFakeSink();
    expect(() =>
      recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "", predictedIssueIds: ["a"] }),
    ).toThrow(/runId/);
    expect(() =>
      recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "r", predictedIssueIds: [] }),
    ).toThrow(/predictedIssueIds/);
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "r", predictedIssueIds: ["a"] });
    expect(() =>
      completeCardAttempt(workspace, sink, {
        cardId: "epc-1",
        runId: "r",
        evaluation: { rounds: [{ fixedIds: [""], missedIds: [] }], baselineFlipRate: 0.1 },
      }),
    ).toThrow(/non-empty strings/);
  });

  it("honestBackfillGate is mechanical on all three inputs", () => {
    expect(honestBackfillGate(evaluation()).ok).toBe(true);
    expect(honestBackfillGate(evaluation({ rounds: [] })).ok).toBe(false);
    expect(honestBackfillGate(evaluation({ baselineFlipRate: 1.5 })).ok).toBe(false);
    expect(honestBackfillGate(evaluation({ baselineFlipRate: Number.NaN })).ok).toBe(false);
    expect(
      honestBackfillGate(
        evaluation({
          rounds: [
            { fixedIds: ["a", "b"], missedIds: [] },
            { fixedIds: ["b", "a"], missedIds: [] },
          ],
        }),
      ).ok,
    ).toBe(true); // order-insensitive agreement
  });

  it("ledger file lives under .devclaw and is append-only JSONL", () => {
    const { sink } = makeFakeSink();
    recordCardAttempt(workspace, sink, { cardId: "epc-1", runId: "run-1", predictedIssueIds: ["a"] });
    expect(cardAttemptsPath(workspace)).toBe(path.join(workspace, CARD_ATTEMPTS_RELPATH));
    const lines = fs.readFileSync(cardAttemptsPath(workspace), "utf-8").trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toMatchObject({ type: "recorded", cardId: "epc-1", runId: "run-1" });
  });
});

// ---------------------------------------------------------------------------
// Part 2 — real claw-mem v7.11+ contract lock (installed package, temp workspace)
// ---------------------------------------------------------------------------

describe("claw-mem card-attempt contract lock (real MemoryManager)", () => {
  let workspace: string;
  let manager: MemoryManager;
  let sink: MemoryManagerSink;
  let cardId: string;

  beforeEach(() => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-attempt-mem-"));
    fs.writeFileSync(path.join(workspace, "MEMORY.md"), "# MEMORY.md\n\n", "utf-8");
    resetMemoryManager();
    manager = new MemoryManager({ workspace, autoDetect: false });
    sink = new MemoryManagerSink(manager as unknown as CardStoreLike);
    const stored = sink.store({
      errorSignature: { trigger: "attempt contract lock", symptom: "symptom for the attempt lock" },
      rootCauseCategory: "state-defect",
      resolution: "run the documented verification before adopting the card again",
    });
    expect(stored).not.toBeNull();
    cardId = stored!.cardId;
  });

  afterEach(() => {
    fs.rmSync(workspace, { recursive: true, force: true });
    resetMemoryManager();
  });

  it("end-to-end: record → honest backfill → stats count the attempt; duplicate runId rejected by mem", () => {
    recordCardAttempt(workspace, sink, { cardId, runId: "run-1", predictedIssueIds: ["a", "b"] });

    // claw-mem's own duplicate-runId rejection (regression lock, lives in mem 7.11+)
    const duplicate = sink.recordAttempt(cardId, { runId: "run-1", predictedIssueIds: ["c"] });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.reason).toContain("already exists");

    const result = completeCardAttempt(workspace, sink, {
      cardId,
      runId: "run-1",
      evaluation: evaluation(),
    });
    expect(result.backfilled).toBe(true);

    const stats = manager.getCardAttemptStats(cardId);
    expect(stats).toMatchObject({
      ok: true,
      attempts: 1,
      backfilled: 1,
      predicted: 2,
      fixed: 1,
      missed: 1,
    });
    if (stats.ok) expect(stats.fixedRate).toBeCloseTo(0.5, 10);

    // mem rejects a second backfill; the sink surfaces it verbatim
    const second = sink.backfillAttempt(cardId, "run-1", { fixedIds: ["a"], missedIds: ["b"] });
    expect(second.ok).toBe(false);
    expect(second.reason).toContain("already backfilled");
  });

  it("single-round attempt stays non-backfilled in real mem stats", () => {
    recordCardAttempt(workspace, sink, { cardId, runId: "run-1", predictedIssueIds: ["a", "b"] });
    const result = completeCardAttempt(workspace, sink, {
      cardId,
      runId: "run-1",
      evaluation: evaluation({ rounds: [{ fixedIds: ["a"], missedIds: ["b"] }] }),
    });
    expect(result.backfilled).toBe(false);

    // mem-side attempt stays unbackfilled → excluded from effectiveness stats
    const card = manager.queryErrorPatternCards({ includeInactive: true })[0];
    const attempt = card.effectiveness.attempts?.[0];
    expect(attempt).toMatchObject({ backfilled: false, fixedIds: [], missedIds: [] });
    expect(manager.getCardAttemptStats(cardId)).toMatchObject({
      ok: true,
      attempts: 1,
      backfilled: 0,
      predicted: 0,
      fixedRate: null,
    });
  });

  it("mem partition rejection surfaces as backfilled=false (foreign id in fixed)", () => {
    recordCardAttempt(workspace, sink, { cardId, runId: "run-1", predictedIssueIds: ["a"] });
    const result = completeCardAttempt(workspace, sink, {
      cardId,
      runId: "run-1",
      evaluation: {
        rounds: [
          { fixedIds: ["a", "foreign"], missedIds: [] },
          { fixedIds: ["a", "foreign"], missedIds: [] },
        ],
        baselineFlipRate: 0.2,
      },
    });
    expect(result.backfilled).toBe(false);
    expect(result.reason).toContain("not in predictedIssueIds");
    expect(manager.getCardAttemptStats(cardId)).toMatchObject({ backfilled: 0, fixedRate: null });
  });
});
