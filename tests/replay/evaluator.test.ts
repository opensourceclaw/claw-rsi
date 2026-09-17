/**
 * claw-rsi v6.0.0-beta.2 — offline replay evaluator tests (design §2-§6).
 * Covers: constructed-sample directionality, absence modeling, C-1 shuffle
 * digest attack, C-2 nonReplayableDimensions lock, C-4 host-tokens disclosure,
 * zero-execution-cost two-layer proof, and the (definitional) non-degradation
 * consistency check.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { createHash } from "crypto";
import {
  evaluateReplay,
  HOST_TOKENS_CALIBER_NOTE,
  REPLAY_BETA_COST_DEFAULT,
  REPLAY_BETA_THROUGHPUT_DEFAULT,
} from "../../src/replay/evaluator.js";
import type { ReplayCandidate, ReplayEvaluationReport } from "../../src/replay/evaluator.js";
import { loadReplayInputs } from "../../src/replay/evaluator-io.js";
import { RSILoop } from "../../src/rsi_loop.js";
import { Proposer } from "../../src/proposer.js";
import { Verifier } from "../../src/verifier.js";
import type { AcceptanceCost } from "../../src/diagnostics/budget.js";

// Dynamic zero-cost guard: node builtin namespaces are non-configurable, so
// vi.spyOn cannot redefine them — child_process is mocked wholesale and the fs
// write face is wrapped with pass-through call counters (both "fs" and
// "node:fs" specifiers; the imported graph does NOT import child_process).
const cpMocks = vi.hoisted(() => ({ exec: vi.fn(), spawn: vi.fn() }));
vi.mock("child_process", () => ({ exec: cpMocks.exec, spawn: cpMocks.spawn }));

const fsGuard = vi.hoisted(() => {
  const counts = { writeFileSync: 0, appendFileSync: 0 };
  const factory = async (importOriginal: () => Promise<Record<string, unknown>>) => {
    const actual = await importOriginal();
    const wrap = (name: "writeFileSync" | "appendFileSync") =>
      (...args: unknown[]) => {
        counts[name] += 1;
        return (actual[name] as (...a: unknown[]) => unknown)(...args);
      };
    return { ...actual, writeFileSync: wrap("writeFileSync"), appendFileSync: wrap("appendFileSync") };
  };
  return { counts, factory };
});
vi.mock("fs", fsGuard.factory);
vi.mock("node:fs", fsGuard.factory);

const digest = (report: ReplayEvaluationReport): string =>
  createHash("sha256").update(JSON.stringify(report)).digest("hex");

function record(id: string, effect: "improved" | "neutral" | "regressed" | null, recordedAt = 1) {
  return {
    proposalId: id,
    title: `P ${id}`,
    targetModule: "mem",
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: effect === null ? null : { proposalId: id, beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 1, effect, delta: {} },
    addedToQueueAt: 1,
    appliedAt: 1,
    verifiedAt: null,
    recordedAt,
  };
}

function cost(cardId: string, cycles: number, attempts: number, tokens?: number): AcceptanceCost {
  return { cardId, cycles, attempts, ...(tokens !== undefined ? { tokens } : {}), recordedAt: "2026-09-17T00:00:00.000Z" };
}

const currentCandidate: ReplayCandidate = { candidateId: "current" };

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

describe("evaluateReplay — real-shape sample (quality available, cost absent)", () => {
  it("evaluates the 3-record sample: quality = mean(+1, 0, 0), throughput from replay rounds, cost N/A", () => {
    const report = evaluateReplay({
      records: [record("a", "neutral"), record("b", "improved"), record("c", "neutral")],
      candidates: [currentCandidate],
    });

    expect(report.terms.quality).toEqual({ value: 0.333333, evaluated: 3, excluded: 0 });
    expect(report.terms.cost).toEqual({ value: null, evaluated: 0, excluded: 0, caliber: null, caliberNote: null });
    expect(report.terms.throughput).toEqual({ productiveOutcomes: 1, available: true });
    expect(report.missing).toEqual(["cost"]);
    // default strategies: maxPerCycle=3 over 3 records → 1 batch → 1 round → 1/1
    expect(report.candidates[0]).toMatchObject({ rounds: 1, throughput: 1, cost: null });
    expect(report.candidates[0].v).toBe(0.383333); // 0.333333 − 0.1·0 + 0.05·1
  });
});

describe("directionality on constructed samples (acceptance 2)", () => {
  const records = [record("a", "improved"), record("b", "improved"), record("c", "neutral"), record("d", "neutral")];

  it("a high-cost sample lowers V; a low-cost sample raises it", () => {
    const high = evaluateReplay({ records, costRecords: [cost("c1", 40, 60)], candidates: [currentCandidate] });
    const low = evaluateReplay({ records, costRecords: [cost("c1", 1, 1)], candidates: [currentCandidate] });

    expect(high.terms.cost?.value).toBe(100);
    expect(low.terms.cost?.value).toBe(2);
    expect(high.candidates[0].v!).toBeLessThan(low.candidates[0].v!);
    expect(low.candidates[0].v! - high.candidates[0].v!).toBeCloseTo(REPLAY_BETA_COST_DEFAULT * 98, 5);
  });

  it("higher parallelism / larger batch raises the throughput term and V", () => {
    const parallel: ReplayCandidate = {
      candidateId: "parallel",
      strategies: [{ decisionPoint: "batch-parallelism", concurrentBatches: 3 }],
    };
    const serial = evaluateReplay({ records, candidates: [currentCandidate] });
    const concurrent = evaluateReplay({ records, candidates: [parallel] });

    // 4 records, maxPerCycle 3 → 2 batches; serial: ceil(2/1)=2 rounds; parallel: ceil(2/3)=1 round
    expect(serial.candidates[0].rounds).toBe(2);
    expect(concurrent.candidates[0].rounds).toBe(1);
    expect(concurrent.candidates[0].v!).toBeGreaterThan(serial.candidates[0].v!);
    expect(concurrent.candidates[0].v! - serial.candidates[0].v!).toBeCloseTo(
      REPLAY_BETA_THROUGHPUT_DEFAULT * (2 / 1 - 2 / 2),
      5,
    );
  });
});

describe("absence modeling (never fill 0 / estimate)", () => {
  it("excludes effect===null records from the quality mean and counts them", () => {
    const report = evaluateReplay({
      records: [record("a", "improved"), record("b", null), record("c", null)],
      candidates: [currentCandidate],
    });
    expect(report.terms.quality).toEqual({ value: 1, evaluated: 1, excluded: 2 });
  });

  it("all-null effects → quality null → v null, missing quality+throughput", () => {
    const report = evaluateReplay({
      records: [record("a", null), record("b", null)],
      candidates: [currentCandidate],
    });
    expect(report.terms.quality.value).toBeNull();
    expect(report.terms.throughput).toEqual({ productiveOutcomes: null, available: false });
    expect(report.candidates[0].v).toBeNull();
    expect(report.missing).toEqual(["quality", "cost", "throughput"]);
  });

  it("empty history → rounds 0 → throughput null", () => {
    const report = evaluateReplay({ records: [], candidates: [currentCandidate] });
    expect(report.candidates[0].rounds).toBe(0);
    expect(report.candidates[0].throughput).toBeNull();
    expect(report.candidates[0].v).toBeNull();
  });

  it("malformed records are ignored with a warning (not counted anywhere)", () => {
    const report = evaluateReplay({
      records: [record("a", "improved"), { proposalId: "x" }, "junk", null],
      candidates: [currentCandidate],
    });
    expect(report.terms.quality).toEqual({ value: 1, evaluated: 1, excluded: 0 });
    expect(report.warnings).toHaveLength(1);
    expect(report.warnings[0]).toContain("malformed history record");
  });
});

describe("cost caliber (single caliber per cohort — never mixed)", () => {
  it("all-tokens cohort → host-tokens caliber with the uncalibrated-β disclosure (C-4)", () => {
    const report = evaluateReplay({
      records: [record("a", "improved")],
      costRecords: [cost("c1", 5, 5, 1000), cost("c2", 3, 3, 3000)],
      candidates: [currentCandidate],
    });
    expect(report.terms.cost.caliber).toBe("host-tokens");
    expect(report.terms.cost.value).toBe(2000);
    expect(report.terms.cost.caliberNote).toBe(HOST_TOKENS_CALIBER_NOTE);
    expect(report.terms.cost.caliberNote).toContain("not calibrated");
  });

  it("mixed cohort → rsi-native caliber for ALL records (tokens ignored), no note", () => {
    const report = evaluateReplay({
      records: [record("a", "improved")],
      costRecords: [cost("c1", 5, 5, 1000), cost("c2", 3, 3)],
      candidates: [currentCandidate],
    });
    expect(report.terms.cost.caliber).toBe("rsi-native");
    expect(report.terms.cost.value).toBe(8); // (5+5)/2 + (3+3)/2
    expect(report.terms.cost.caliberNote).toBeNull();
  });

  it("rsi-native caliber NEVER carries the note (reverse-misinformation guard, review M-2)", () => {
    const report = evaluateReplay({
      records: [record("a", "improved")],
      costRecords: [cost("c1", 2, 3), cost("c2", 1, 1)], // no tokens anywhere → rsi-native
      candidates: [currentCandidate],
    });
    expect(report.terms.cost.caliber).toBe("rsi-native");
    expect(report.terms.cost.caliberNote).toBeNull();
  });
});

describe("C-1 — order independence is actively attacked", () => {
  const base = [
    record("e1", "improved", 5),
    record("e2", "regressed", 1),
    record("e3", "neutral", 3),
    record("e4", null, 2),
    record("e5", "improved", 4),
  ];
  const costs = [cost("card-2", 2, 3), cost("card-1", 1, 1, 50)];

  it("double run and every permutation produce identical digests", () => {
    const evaluate = (records: unknown[]) =>
      evaluateReplay({ records, costRecords: costs, candidates: [currentCandidate, { candidateId: "alt", strategies: [{ decisionPoint: "proposal-selection", maxPerCycle: 2 }] }] });

    const baseline = digest(evaluate(base));
    expect(digest(evaluate(base))).toBe(baseline); // double run

    const permutations: unknown[][] = [[...base].reverse()];
    for (let seed = 1; seed <= 6; seed++) permutations.push(shuffle(base, mulberry32(seed)));
    for (const permuted of permutations) {
      expect(digest(evaluate(permuted))).toBe(baseline);
    }
  });
});

describe("C-2 — nonReplayableDimensions never degrades to silence", () => {
  it("candidates differing only on scoring-weights score identically AND report the dimension", () => {
    const weightsA = { decisionPoint: "scoring-weights" as const, effort: { tune: 0.9, add: 0.6, remove: 0.5, replace: 0.3, disable: 0.7 }, risk: { low: 0.9, medium: 0.5, high: 0.2 }, regressionPenalty: 0.9 };
    const weightsB = { decisionPoint: "scoring-weights" as const, effort: { tune: 0.1, add: 0.2, remove: 0.3, replace: 0.4, disable: 0.5 }, risk: { low: 0.1, medium: 0.2, high: 0.3 }, regressionPenalty: 0.1 };
    const report = evaluateReplay({
      records: [record("a", "improved"), record("b", "neutral")],
      candidates: [
        { candidateId: "w-a", strategies: [weightsA] },
        { candidateId: "w-b", strategies: [weightsB] },
      ],
    });

    const [a, b] = report.candidates;
    expect(a.v).toBe(b.v);
    expect(a.nonReplayableDimensions).toEqual(["scoring-weights"]);
    expect(b.nonReplayableDimensions).toEqual(["scoring-weights"]);
  });

  it("a candidate targeting only replayable points reports no non-replayable dimensions", () => {
    const report = evaluateReplay({
      records: [record("a", "improved")],
      candidates: [{ candidateId: "r", strategies: [{ decisionPoint: "proposal-selection", maxPerCycle: 5 }] }],
    });
    expect(report.candidates[0].nonReplayableDimensions).toEqual([]);
  });
});

describe("non-degradation check (definitional tautology — implementation-regression guard ONLY)", () => {
  it("best V is never below the current candidate's V (trivially true; asserted to catch implementation drift)", () => {
    const report = evaluateReplay({
      records: [record("a", "improved"), record("b", "improved")],
      costRecords: [cost("c", 2, 2)],
      candidates: [
        currentCandidate,
        { candidateId: "big-batch", strategies: [{ decisionPoint: "proposal-selection", maxPerCycle: 10 }] },
        { candidateId: "worst", strategies: [{ decisionPoint: "proposal-selection", maxPerCycle: 1 }, { decisionPoint: "batch-parallelism", concurrentBatches: 1 }] },
      ],
    });
    const current = report.candidates.find((c) => c.candidateId === "current")!;
    const best = report.candidates.find((c) => c.candidateId === report.bestCandidateId)!;
    expect(best.v!).toBeGreaterThanOrEqual(current.v!);
    expect(report.deltaVsCurrent).not.toBeNull();
  });
});

describe("betas are configurable", () => {
  it("custom betas change V deterministically", () => {
    const report = evaluateReplay({
      records: [record("a", "improved")],
      costRecords: [cost("c", 10, 0)],
      candidates: [currentCandidate],
      betas: { cost: 0.5, throughput: 0 },
    });
    // quality 1 − 0.5·10 + 0 = −4
    expect(report.candidates[0].v).toBe(-4);
  });
});

describe("zero-execution-cost proof (design §5)", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-eval-guard-"));
    fs.mkdirSync(path.join(tmpDir, ".devclaw"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, ".devclaw", "rsi-history.json"), JSON.stringify([record("a", "improved")]), "utf-8");
    fs.writeFileSync(path.join(tmpDir, ".devclaw", "rsi-acceptance-costs.jsonl"), `${JSON.stringify(cost("c", 1, 1))}\n`, "utf-8");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    try {
      fs.rmSync(tmpDir, { recursive: true });
    } catch {
      // best-effort cleanup
    }
  });

  it("static: evaluator.ts import face is free of execution entries", () => {
    const source = fs.readFileSync(path.resolve(__dirname, "../../src/replay/evaluator.ts"), "utf-8");
    const importLines = source
      .split("\n")
      .filter((line) => /^\s*(import|export)\b/.test(line) && line.includes("from"));
    expect(importLines.length).toBeGreaterThan(0);
    const banned = ["rsi_loop", "proposer", "verifier", "proposal-scorer", "child_process", "/agents/", "openai", "express", "axios", "node:http", "node:net"];
    for (const line of importLines) {
      for (const token of banned) {
        expect(line).not.toContain(token);
      }
    }
    expect(source).not.toMatch(/\brequire\s*\(/);
  });

  it("dynamic: evaluation + input loading call zero execution/agent/write entries", () => {
    // Install spies / reset write counters AFTER the fixture writes above.
    const spies = [
      vi.spyOn(RSILoop.prototype, "runCycle"),
      vi.spyOn(Proposer.prototype, "propose"),
      vi.spyOn(Verifier.prototype, "verify"),
    ];
    fsGuard.counts.writeFileSync = 0;
    fsGuard.counts.appendFileSync = 0;

    const inputs = loadReplayInputs({ workspace: tmpDir });
    const report = evaluateReplay({ ...inputs, candidates: [currentCandidate] });

    expect(report.candidates[0].v).not.toBeNull();
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
    expect(fsGuard.counts.writeFileSync).toBe(0);
    expect(fsGuard.counts.appendFileSync).toBe(0);
    expect(cpMocks.exec).not.toHaveBeenCalled();
    expect(cpMocks.spawn).not.toHaveBeenCalled();
  });
});
