/**
 * claw-rsi v6.13.0 — RSILoop SIM attempt wiring tests (Mem-RSI 2.4).
 *
 * Asserts the loop's stage discipline:
 *  - pre-registration happens in the propose stage, BEFORE verify/adoption;
 *  - backfill happens at verify's end, and only when evaluation evidence exists;
 *  - default (simAttempts off) leaves cycles untouched.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import { RSILoop } from "../src/rsi_loop.js";
import { Observer } from "../src/observer.js";
import { MemoryManagerSink } from "../src/error-pattern-sink.js";
import type { ErrorPatternSink, AttemptSink, CardStoreLike } from "../src/error-pattern-sink.js";
import { readCardAttemptLedger, cardAttemptsPath } from "../src/attempt-ledger.js";
import type { AttemptEvaluation } from "../src/attempt-ledger.js";

interface Harness {
  sink: ErrorPatternSink;
  attemptSink: AttemptSink;
  calls: string[];
}

function makeHarness(): Harness {
  const calls: string[] = [];
  let nextCard = 1;
  const sink: ErrorPatternSink = {
    match: () => [],
    recordHit: (id) => { calls.push(`hit:${id}`); },
    store: () => {
      calls.push("store");
      return { cardId: `epc-${nextCard++}` };
    },
  };
  const attemptSink: AttemptSink = {
    recordAttempt: (cardId, opts) => {
      calls.push(`record:${cardId}:${opts.predictedIssueIds.join(",")}`);
      return { ok: true, cardId, runId: opts.runId, attempts: 1 };
    },
    backfillAttempt: (cardId, runId, opts) => {
      calls.push(`backfill:${cardId}:${opts.fixedIds.join(",")}|${opts.missedIds.join(",")}`);
      return { ok: true, cardId, runId, fixed: opts.fixedIds.length, missed: opts.missedIds.length };
    },
    getAttemptStats: (cardId) => ({ ok: true, cardId, attempts: 1, backfilled: 1 }),
  };
  return { sink, attemptSink, calls };
}

function unhealthyObserver(): Observer {
  const observer = new Observer();
  observer.unregister("healthScore");
  observer.unregister("coverageScore");
  observer.unregister("performanceScore");
  observer.register("healthScore", "mock", () => 0.3);      // gap 57% → critical
  observer.register("coverageScore", "mock", () => 0.2);    // gap 67% → critical
  observer.register("performanceScore", "mock", () => 0.9); // healthy
  return observer;
}

const EVALUATION: AttemptEvaluation = {
  rounds: [
    { fixedIds: ["issue-1"], missedIds: ["issue-2"] },
    { fixedIds: ["issue-1"], missedIds: ["issue-2"] },
  ],
  baselineFlipRate: 0.05,
};

describe("RSILoop SIM attempt wiring (v6.13.0)", () => {
  let workspace: string;

  beforeEach(() => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-loop-sim-"));
  });

  afterEach(() => {
    fs.rmSync(workspace, { recursive: true, force: true });
  });

  it("records predicted attempts before verify and backfills at verify's end", () => {
    const h = makeHarness();
    const loop = new RSILoop({
      observer: unhealthyObserver(),
      errorPatternSink: h.sink,
      attemptSink: h.attemptSink,
      divergenceLedgerWorkspace: workspace,
      config: {
        simAttempts: true,
        predictedIssueIds: ["issue-1", "issue-2"],
        attemptEvaluation: EVALUATION,
      },
    });

    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.runId).toMatch(/^rsi-/);
    // Two critical findings → two cards → two attempts, recorded before backfills.
    const records = h.calls.filter(c => c.startsWith("record:"));
    const backfills = h.calls.filter(c => c.startsWith("backfill:"));
    expect(records).toHaveLength(2);
    expect(backfills).toHaveLength(2);
    expect(h.calls.indexOf(records[0])).toBeLessThan(h.calls.indexOf(backfills[0]));
    expect(records[0]).toBe("record:epc-1:issue-1,issue-2");

    const merged = readCardAttemptLedger(workspace);
    expect(merged.size).toBe(2);
    for (const entry of merged.values()) {
      expect(entry.recorded).toBeDefined();
      expect(entry.completed).toMatchObject({ backfilled: true, evaluationRounds: 2 });
    }
    expect(fs.existsSync(cardAttemptsPath(workspace))).toBe(true);
  });

  it("without evaluation evidence, attempts stay pending (no backfill call, non-backfilled ledger)", () => {
    const h = makeHarness();
    const loop = new RSILoop({
      observer: unhealthyObserver(),
      errorPatternSink: h.sink,
      attemptSink: h.attemptSink,
      divergenceLedgerWorkspace: workspace,
      config: { simAttempts: true, predictedIssueIds: ["issue-1"] },
    });

    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.runId).toMatch(/^rsi-/);
    expect(h.calls.filter(c => c.startsWith("record:"))).toHaveLength(2);
    expect(h.calls.filter(c => c.startsWith("backfill:"))).toEqual([]);

    const merged = readCardAttemptLedger(workspace);
    expect(merged.size).toBe(2);
    for (const entry of merged.values()) {
      expect(entry.recorded).toBeDefined();
      expect(entry.completed).toBeUndefined();
    }
  });

  it("default (simAttempts off) keeps cycles byte-identical: no attempt calls, no runId", () => {
    const h = makeHarness();
    const loop = new RSILoop({
      observer: unhealthyObserver(),
      errorPatternSink: h.sink,
      attemptSink: h.attemptSink,
      divergenceLedgerWorkspace: workspace,
      config: { predictedIssueIds: ["issue-1"], attemptEvaluation: EVALUATION },
    });

    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.runId).toBeUndefined();
    expect(h.calls.filter(c => c.startsWith("record:") || c.startsWith("backfill:"))).toEqual([]);
    expect(readCardAttemptLedger(workspace).size).toBe(0);
  });

  it("empty predictedIssueIds warns and skips pre-registration (never fabricates ids)", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const h = makeHarness();
      const loop = new RSILoop({
        observer: unhealthyObserver(),
        errorPatternSink: h.sink,
        attemptSink: h.attemptSink,
        divergenceLedgerWorkspace: workspace,
        config: { simAttempts: true, predictedIssueIds: [], attemptEvaluation: EVALUATION },
      });

      const result = loop.runCycle();

      expect(result.success).toBe(true);
      expect(result.runId).toBeUndefined();
      expect(h.calls.filter(c => c.startsWith("record:") || c.startsWith("backfill:"))).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("predictedIssueIds is empty"));
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("no attempt sink available degrades with a warning, cycle still succeeds", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const h = makeHarness();
      const loop = new RSILoop({
        observer: unhealthyObserver(),
        errorPatternSink: h.sink, // plain fake — not an AttemptSink, no attemptSink injected
        divergenceLedgerWorkspace: workspace,
        config: { simAttempts: true, predictedIssueIds: ["issue-1"], attemptEvaluation: EVALUATION },
      });

      const result = loop.runCycle();

      expect(result.success).toBe(true);
      expect(result.runId).toBeUndefined();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("no attempt sink"));
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("a MemoryManagerSink used as errorPatternSink doubles as the attempt sink (default reuse)", () => {
    const calls: string[] = [];
    let nextCard = 1;
    // instanceof requires the real class; use a real sink with an injected manager stub.
    const managerStub: CardStoreLike = {
      matchErrorPattern: () => [],
      recordErrorPatternHit: () => {},
      storeErrorPatternCard: () => ({ ok: true, cardId: `epc-mem-${nextCard++}` }),
      recordCardAttempt: (cardId: string) => { calls.push(`record:${cardId}`); return { ok: true }; },
      backfillCardAttempt: (cardId: string) => { calls.push(`backfill:${cardId}`); return { ok: true }; },
      getCardAttemptStats: () => ({ ok: true }),
    };
    const realSink = new MemoryManagerSink(managerStub);
    const loop = new RSILoop({
      observer: unhealthyObserver(),
      errorPatternSink: realSink,
      divergenceLedgerWorkspace: workspace,
      config: {
        simAttempts: true,
        predictedIssueIds: ["issue-1"],
        attemptEvaluation: EVALUATION,
      },
    });

    const result = loop.runCycle();

    expect(result.success).toBe(true);
    expect(result.runId).toMatch(/^rsi-/);
    expect(calls.filter(c => c.startsWith("record:"))).toHaveLength(2);
    expect(calls.filter(c => c.startsWith("backfill:"))).toHaveLength(2);
  });
});
