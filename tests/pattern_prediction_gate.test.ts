// v6.12 (SIM §4-2) — PatternLibrary promotion gate + prediction preservation.
// A card carrying an unbackfilled prediction cannot promote under enforce;
// observe warns + escape-logs. Legacy cards (no prediction field) keep the
// pre-v6.12 surface in this release.

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { PatternLibrary } from "../src/evolution/pattern_library.js";
import { PatternMerger } from "../src/evolution/pattern_merger.js";
import type { MinedPattern } from "../src/evolution/types.js";

function card(over: Partial<MinedPattern> = {}): MinedPattern {
  return {
    id: "card-1",
    type: "error_recovery",
    content: "when schema validation fails, run the migration guard before retrying",
    source: "test",
    frequency: 2,
    confidence: 0.9,
    firstSeen: 1,
    lastSeen: 2,
    supportingEvidence: ["contrast:1"],
    ...over,
  };
}

const backfilled = {
  predictedTaskIds: ["task-1"],
  fixedIds: ["task-1"],
  missedIds: [],
  backfilled: true,
  predictedAt: 1,
  backfilledAt: 2,
};

const unbackfilled = { predictedTaskIds: ["task-1"], backfilled: false, predictedAt: 1 };

describe("SIM prediction promotion gate (PatternLibrary)", () => {
  let gateHome: string;

  beforeEach(() => {
    gateHome = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-pattern-gate-"));
  });

  afterEach(() => {
    fs.rmSync(gateHome, { recursive: true, force: true });
  });

  it("unbackfilled prediction: observe allows + escape-logs, enforce excludes", () => {
    const library = new PatternLibrary();
    library.ingestCards([card({ prediction: unbackfilled })]);

    expect(library.promotable({ predictionActivation: "enforce", gateHome })).toHaveLength(0);

    const observed = library.promotable({ predictionActivation: "observe", gateHome });
    expect(observed).toHaveLength(1);
    expect(observed[0].prediction).toEqual(unbackfilled);

    const log = fs
      .readFileSync(path.join(gateHome, "escape-log.jsonl"), "utf-8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(log[0].kind).toBe("prediction-not-backfilled");
    expect(typeof log[0].subjectId).toBe("string");
    expect(log[0].mode).toBe("observe");
  });

  it("backfilled prediction promotes; legacy card (no prediction) keeps the old surface", () => {
    const library = new PatternLibrary();
    library.ingestCards([
      card({ id: "card-done", prediction: backfilled }),
      card({ id: "card-legacy", content: "legacy experience card content" }),
    ]);

    const promoted = library.promotable({ predictionActivation: "enforce", gateHome });
    expect(promoted).toHaveLength(2);
    expect(promoted.some((entry) => entry.prediction?.backfilled === true)).toBe(true);
    expect(promoted.some((entry) => entry.prediction === undefined)).toBe(true);
  });

  it("PatternMerger preserves a prediction and prefers the backfilled record", () => {
    const merger = new PatternMerger();
    const merged = merger.merge(
      [card({ prediction: unbackfilled })],
      [card({ prediction: backfilled })],
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].prediction?.backfilled).toBe(true);
    expect(merged[0].prediction?.fixedIds).toEqual(["task-1"]);
  });
});
