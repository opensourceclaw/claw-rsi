/**
 * claw-rsi v6.0.0-beta.3 — ReflectRecord (structured branch-fact form) tests.
 *
 * Covers: C-1 same-source lock between distill() and distillRecords(), facts-only
 * shape (no decision annotations), determinism (sorted deltas), absence modeling
 * (effect missing → null / [] — never estimated), and the machine-readable
 * pre-registration block (review C-2).
 */

import { describe, it, expect, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createHash } from "crypto";
import { AB_PREREGISTRATION, ReflectStage } from "../src/reflect-stage.js";
import { HistoryStore } from "../src/history-store.js";
import type { HistoryRecord } from "../src/history-store.js";
import { EffectTracker } from "../src/effect-tracker.js";

const dirs: string[] = [];

function makeContext(maxDrafts?: number) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-reflect-rec-"));
  dirs.push(dir);
  const history = new HistoryStore(path.join(dir, "history.json"));
  const effects = new EffectTracker(path.join(dir, "effects.json"), 7);
  const stage = new ReflectStage({ history, effects, ...(maxDrafts !== undefined ? { maxDrafts } : {}) });
  return { history, effects, stage };
}

function improvedEffect(proposalId: string, delta: Record<string, number> = { performanceScore: 0.1 }) {
  return {
    proposalId,
    beforeMetrics: {},
    afterMetrics: {},
    appliedAt: 1,
    measuredAt: 1,
    effect: "improved" as const,
    delta,
  };
}

function seedRecord(overrides: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    proposalId: "p1",
    title: "Proposal p1",
    targetModule: "mem",
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: null,
    addedToQueueAt: 1,
    appliedAt: 1,
    verifiedAt: null,
    recordedAt: 100,
    ...overrides,
  };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try {
      fs.rmSync(dir, { recursive: true });
    } catch {
      // best-effort cleanup
    }
  }
});

describe("distillRecords — C-1 same-source lock", () => {
  it("corresponds 1:1 with distill() on the same input (count, order, kind, proposalId)", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "a", finalStatus: "applied", recordedAt: 300, effect: improvedEffect("a") }));
    history.record(seedRecord({ proposalId: "b", finalStatus: "rejected", recordedAt: 200 }));
    history.record(seedRecord({ proposalId: "c", finalStatus: "pending", recordedAt: 250 })); // non-terminal: excluded by both
    history.record(seedRecord({ proposalId: "d", finalStatus: "applied", recordedAt: 100, effect: improvedEffect("d") }));

    const drafts = stage.distill();
    const records = stage.distillRecords();

    expect(records).toHaveLength(drafts.length);
    expect(records.map((r) => r.proposalId)).toEqual(["a", "b", "d"]); // recordedAt desc, terminal only
    for (let i = 0; i < drafts.length; i++) {
      expect(records[i].kind).toBe(drafts[i].kind);
      expect(drafts[i].relatedProposalIds?.[0]).toBe(records[i].proposalId);
    }
  });

  it("honors the same maxDrafts truncation on both faces", () => {
    const { history, stage } = makeContext(2);
    for (let i = 1; i <= 4; i++) {
      history.record(seedRecord({ proposalId: `p${i}`, recordedAt: i, effect: improvedEffect(`p${i}`) }));
    }
    expect(stage.distill()).toHaveLength(2);
    expect(stage.distillRecords().map((r) => r.proposalId)).toEqual(["p4", "p3"]);
  });

  it("classifies identically through the EffectTracker fallback (record effect null)", () => {
    const { history, effects, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p9", recordedAt: 1 })); // effect null
    effects.storePending("p9", { performanceScore: 0.9 });
    effects.recordAfter("p9", { performanceScore: 0.5 }, {
      touchedBehaviors: ["performanceScore"],
      regressionRisk: "high",
      regressionTested: false,
    });

    const [draft] = stage.distill();
    const [record] = stage.distillRecords();
    expect(draft.kind).toBe("failure-diagnosis");
    expect(record.kind).toBe("failure-diagnosis");
    expect(record.effectVerdict).toBe("regressed");
  });
});

describe("ReflectRecord — facts only (no decision annotations; 标注即造数)", () => {
  it("exposes exactly the registered fact fields", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ effect: improvedEffect("p1") }));
    const [record] = stage.distillRecords();
    expect(Object.keys(record).sort()).toEqual(
      ["delta", "effectVerdict", "finalStatus", "kind", "precisionFacePresent", "proposalId", "recordedAt"].sort(),
    );
    // No decision-trajectory carrier of any kind.
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("decisionPoint");
    expect(serialized).not.toContain("trajectory");
    expect(serialized).not.toContain("annotation");
  });

  it("sorts delta by dimension (deterministic) and copies existence, not content", () => {
    const { history, effects, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p1", effect: null }));
    effects.storePending("p1", { z: 1, a: 1 });
    effects.recordAfter("p1", { z: 1.2, a: 1.1 }, {
      touchedBehaviors: ["a"],
      regressionRisk: "low",
      regressionTested: true,
    });

    const [record] = stage.distillRecords();
    expect(record.delta.map((d) => d.dimension)).toEqual(["a", "z"]);
    expect(record.precisionFacePresent).toBe(true);
    expect(JSON.stringify(record)).not.toContain("touchedBehaviors"); // existence only

    const again = stage.distillRecords();
    expect(again).toEqual(stage.distillRecords());
    expect(again[0]).toEqual(record);
  });
});

describe("absence modeling (never estimated)", () => {
  it("missing effect → effectVerdict null, delta [], precisionFacePresent false", () => {
    const { history, stage } = makeContext();
    history.record(seedRecord({ proposalId: "p1", finalStatus: "rejected", effect: null }));
    const [record] = stage.distillRecords();
    expect(record.effectVerdict).toBeNull();
    expect(record.delta).toEqual([]);
    expect(record.precisionFacePresent).toBe(false);
  });

  it("empty history → empty records", () => {
    const { stage } = makeContext();
    expect(stage.distillRecords()).toEqual([]);
  });

  it("offline: distillRecords performs zero writes (store files byte-identical)", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-reflect-ro-"));
    dirs.push(dir);
    const historyPath = path.join(dir, "history.json");
    const effectsPath = path.join(dir, "effects.json");
    const history = new HistoryStore(historyPath);
    const effects = new EffectTracker(effectsPath, 7);
    history.record(seedRecord({ effect: improvedEffect("p1") }));

    const before = {
      history: createHash("sha256").update(fs.readFileSync(historyPath)).digest("hex"),
      effects: fs.existsSync(effectsPath)
        ? createHash("sha256").update(fs.readFileSync(effectsPath)).digest("hex")
        : null,
    };
    new ReflectStage({ history, effects }).distillRecords();
    const after = {
      history: createHash("sha256").update(fs.readFileSync(historyPath)).digest("hex"),
      effects: fs.existsSync(effectsPath)
        ? createHash("sha256").update(fs.readFileSync(effectsPath)).digest("hex")
        : null,
    };
    expect(after).toEqual(before);
  });
});

describe("AB_PREREGISTRATION — machine-readable registration (C-2)", () => {
  it("pins the three preconditions, verdict vocabulary, and source", () => {
    expect(AB_PREREGISTRATION.source).toContain("v6.0.0-beta.3-reflection-rework-design.md");
    expect(AB_PREREGISTRATION.preconditions.map((p) => p.id)).toEqual([
      "replayability-input-face",
      "comparable-difference",
      "sample-size",
    ]);
    expect(AB_PREREGISTRATION.verdicts).toContain("not determinable");
    expect(AB_PREREGISTRATION.wordingDiscipline.length).toBeGreaterThan(0);
  });

  it("states that the input-face precondition is NOT met as of beta.3", () => {
    const inputFace = AB_PREREGISTRATION.preconditions.find((p) => p.id === "replayability-input-face");
    expect(inputFace?.requirement).toContain("NOT met as of beta.3");
  });
});
