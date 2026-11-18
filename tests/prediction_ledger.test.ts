// v6.12 (SIM, arXiv 2611.18856 §4-2) — pre-registered prediction ledger.
// Propose-time prediction, verify-time backfill, observe-first promotion gate.

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  backfillPrediction,
  evaluatePredictionPromotionGate,
  predictionGateActivation,
  predictionsPath,
  readPredictions,
  recordPrediction,
  registerProposalPredictions,
  summarizePredictionEvidence,
} from "../src/evolution/prediction_ledger.js";
import { evaluateAdmission } from "../src/sandbox/admission.js";

describe("SIM prediction ledger (v6.12)", () => {
  let workspace: string;
  let gateHome: string;

  beforeEach(() => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-predictions-"));
    gateHome = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-prediction-gate-"));
  });

  afterEach(() => {
    fs.rmSync(workspace, { recursive: true, force: true });
    fs.rmSync(gateHome, { recursive: true, force: true });
  });

  it("records a prediction before evaluation (durable JSONL, timestamped)", () => {
    const prediction = recordPrediction(workspace, {
      proposalId: "p1",
      predictedTaskIds: ["task-a", "task-b"],
      now: 1000,
    });
    expect(prediction).toEqual({
      predictedTaskIds: ["task-a", "task-b"],
      backfilled: false,
      predictedAt: 1000,
    });

    const raw = fs.readFileSync(predictionsPath(workspace), "utf-8").trim();
    expect(JSON.parse(raw)).toEqual({
      type: "predicted",
      proposalId: "p1",
      predictedTaskIds: ["task-a", "task-b"],
      at: 1000,
    });
    expect(readPredictions(workspace).get("p1")?.backfilled).toBe(false);
  });

  it("rejects duplicate predictions and invalid predicted ids", () => {
    recordPrediction(workspace, { proposalId: "p1", predictedTaskIds: ["a"], now: 1 });
    expect(() => recordPrediction(workspace, { proposalId: "p1", predictedTaskIds: ["b"] })).toThrow(
      /already recorded/,
    );
    expect(() => recordPrediction(workspace, { proposalId: "", predictedTaskIds: ["a"] })).toThrow(
      /proposalId/,
    );
    expect(() => recordPrediction(workspace, { proposalId: "p2", predictedTaskIds: [] })).toThrow(
      /non-empty/,
    );
    expect(() => recordPrediction(workspace, { proposalId: "p3", predictedTaskIds: ["a", " "] })).toThrow(
      /non-empty strings/,
    );
  });

  it("backfills a complete partition and preserves missed (never silently dropped)", () => {
    recordPrediction(workspace, { proposalId: "p1", predictedTaskIds: ["t1", "t2", "t3"], now: 1000 });
    const backfilled = backfillPrediction(workspace, {
      proposalId: "p1",
      fixedIds: ["t1"],
      missedIds: ["t2", "t3"],
      now: 2000,
    });
    expect(backfilled).toMatchObject({
      backfilled: true,
      fixedIds: ["t1"],
      missedIds: ["t2", "t3"],
      predictedAt: 1000,
      backfilledAt: 2000,
    });
    expect(readPredictions(workspace).get("p1")?.backfilled).toBe(true);
    expect(readPredictions(workspace).get("p1")?.missedIds).toEqual(["t2", "t3"]);
  });

  it("rejects inconsistent or repeated backfills", () => {
    recordPrediction(workspace, { proposalId: "p1", predictedTaskIds: ["t1", "t2"], now: 1 });

    expect(() =>
      backfillPrediction(workspace, { proposalId: "p1", fixedIds: ["t1", "x"], missedIds: ["t2"] }),
    ).toThrow(/not in predictedTaskIds/);
    expect(() =>
      backfillPrediction(workspace, { proposalId: "p1", fixedIds: ["t1"], missedIds: ["t1"] }),
    ).toThrow(/both fixed and missed/);
    expect(() =>
      backfillPrediction(workspace, { proposalId: "p1", fixedIds: ["t1"], missedIds: [] }),
    ).toThrow(/backfill incomplete/);

    backfillPrediction(workspace, { proposalId: "p1", fixedIds: ["t1"], missedIds: ["t2"], now: 2 });
    expect(() =>
      backfillPrediction(workspace, { proposalId: "p1", fixedIds: ["t1"], missedIds: ["t2"] }),
    ).toThrow(/already backfilled/);
    expect(() =>
      backfillPrediction(workspace, { proposalId: "nope", fixedIds: [], missedIds: [] }),
    ).toThrow(/no prediction recorded/);
  });

  it("registerProposalPredictions pre-registers every candidate idempotently", () => {
    const proposals = [{ id: "p1" }, { id: "p2" }];
    const first = registerProposalPredictions(workspace, proposals, ["t1", "t2"], 100);
    expect(first).toHaveLength(2);
    expect(first.every((entry) => entry.predictedTaskIds.join(",") === "t1,t2")).toBe(true);
    expect(first.every((entry) => entry.backfilled === false)).toBe(true);

    // Idempotent: an existing record is kept, no duplicate append, no rewrite.
    const second = registerProposalPredictions(workspace, proposals, ["t9"], 200);
    expect(second.map((entry) => entry.predictedTaskIds)).toEqual([
      ["t1", "t2"],
      ["t1", "t2"],
    ]);
    expect(readPredictions(workspace).size).toBe(2);
    expect(fs.readFileSync(predictionsPath(workspace), "utf-8").trim().split("\n")).toHaveLength(2);
  });

  it("summarizes only backfilled predictions (selector calibration input)", () => {
    recordPrediction(workspace, { proposalId: "p1", predictedTaskIds: ["t1", "t2"], now: 1 });
    backfillPrediction(workspace, { proposalId: "p1", fixedIds: ["t1"], missedIds: ["t2"], now: 2 });
    recordPrediction(workspace, { proposalId: "p2", predictedTaskIds: ["t3", "t4"], now: 3 });

    const summary = summarizePredictionEvidence(readPredictions(workspace).values());
    expect(summary).toEqual({ predicted: 2, fixed: 1, missed: 1, hitRate: 0.5 });
    expect(summarizePredictionEvidence([])).toEqual({ predicted: 0, fixed: 0, missed: 0, hitRate: null });
  });

  it("promotion gate: observe warns + escape-logs; enforce blocks; backfilled passes; off skips", () => {
    const unbackfilled = { predictedTaskIds: ["t1"], backfilled: false, predictedAt: 1 };
    const backfilled = {
      predictedTaskIds: ["t1"],
      fixedIds: ["t1"],
      missedIds: [],
      backfilled: true,
      predictedAt: 1,
      backfilledAt: 2,
    };

    expect(
      evaluatePredictionPromotionGate({ subjectId: "c1", prediction: backfilled, activation: "enforce", gateHome }),
    ).toMatchObject({ allowed: true, warned: false, reason: "prediction backfilled" });
    expect(
      evaluatePredictionPromotionGate({ subjectId: "c1", prediction: unbackfilled, activation: "enforce", gateHome }),
    ).toMatchObject({ allowed: false, warned: false, reason: "prediction not backfilled" });
    expect(
      evaluatePredictionPromotionGate({ subjectId: "c1", prediction: undefined, activation: "enforce", gateHome }),
    ).toMatchObject({ allowed: false, reason: "no prediction recorded" });

    const observed = evaluatePredictionPromotionGate({
      subjectId: "c1",
      prediction: unbackfilled,
      activation: "observe",
      gateHome,
    });
    expect(observed).toMatchObject({ allowed: true, warned: true, reason: "prediction not backfilled" });

    const log = fs
      .readFileSync(path.join(gateHome, "escape-log.jsonl"), "utf-8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(log[0].kind).toBe("prediction-not-backfilled");
    expect(log[0].subjectId).toBe("c1");
    expect(log[0].mode).toBe("observe");

    expect(
      evaluatePredictionPromotionGate({ subjectId: "c1", prediction: unbackfilled, activation: "off", gateHome }),
    ).toMatchObject({ allowed: true, warned: false });
  });

  it("gate activation defaults to observe and reads the env override", () => {
    expect(predictionGateActivation({})).toBe("observe");
    expect(predictionGateActivation({ RSI_PREDICTION_GATE: "enforce" })).toBe("enforce");
    expect(predictionGateActivation({ RSI_PREDICTION_GATE: "off" })).toBe("off");
    expect(predictionGateActivation({ RSI_PREDICTION_GATE: "nonsense" })).toBe("observe");
  });

  it("predictions are selector evidence only — the admission criterion is unchanged", () => {
    const input = { deltaHat: -2, validationSource: "fresh:after-run", config: { validationSamples: 3 } };
    const admission = evaluateAdmission(input);
    recordPrediction(workspace, { proposalId: "p1", predictedTaskIds: ["t1"], now: 1 });
    backfillPrediction(workspace, { proposalId: "p1", fixedIds: ["t1"], missedIds: [], now: 2 });
    // A prediction/backfill record does not enter evaluateAdmission at all.
    expect(evaluateAdmission(input)).toEqual(admission);
    expect(admission.bound).toBeLessThan(0);
  });

  it("tolerates malformed ledger lines", () => {
    fs.mkdirSync(path.dirname(predictionsPath(workspace)), { recursive: true });
    fs.writeFileSync(
      predictionsPath(workspace),
      `${JSON.stringify({ type: "predicted", proposalId: "p1", predictedTaskIds: ["t1"], at: 1 })}\n{ not json\n`,
      "utf-8",
    );
    expect(readPredictions(workspace).get("p1")?.predictedTaskIds).toEqual(["t1"]);
  });
});
