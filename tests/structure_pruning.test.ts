/**
 * claw-rsi v6.4.0 E4 — structure pruning, pure functions (design §7).
 *
 * A: eligibility — window with no positive gain ⇒ suggestion; any positive gain
 *    (label or primary-key delta) ⇒ not eligible; insufficient samples ⇒ not
 *    eligible; zero records ⇒ not eligible (ruling R1/R7).
 * B: audit chain — self-contained row fields (target/component/window/
 *    evidenceRefs/gainSummary, ruling R2).
 * C: explore-first suppression (ruling R3) + evaluatePruningAll enumeration.
 *
 * Report-only: the module never deletes anything (no execution path).
 */

import { describe, expect, it } from "vitest";
import {
  PRUNE_GAIN_EPS,
  PRUNE_MIN_SAMPLES,
  PRUNE_WINDOW,
  evaluatePruning,
  evaluatePruningAll,
  isPositiveGain,
  type PruningRecordView,
} from "../src/evolution/structure_pruning.js";
import type { EvoTarget } from "../src/evolution/types.js";
import { TARGET_TO_COMPONENT } from "../src/evolution/types.js";

type Eff = "improved" | "regressed" | "neutral";

function rec(id: string, effect: Eff | null, delta?: Record<string, number>): PruningRecordView {
  return { proposalId: id, effect: effect === null ? null : delta === undefined ? { effect } : { effect, delta } };
}

function noGain(id: string): PruningRecordView {
  return rec(id, "neutral", { healthScore: -0.01 });
}

// ── A. eligibility ──────────────────────────────────────────────────────────

describe("E4 — evaluatePruning eligibility", () => {
  it("A1: ≥ m effect records, none positive ⇒ suggestion with full audit row", () => {
    const s = evaluatePruning({ target: "mem", records: [noGain("h1"), noGain("h2"), noGain("h3")] });
    expect(s).not.toBeNull();
    expect(s!.target).toBe("mem");
    expect(s!.component).toBe(TARGET_TO_COMPONENT.mem);
    expect(s!.window).toEqual({ sampleCount: 3, minSamples: PRUNE_MIN_SAMPLES, windowSize: PRUNE_WINDOW });
    expect(s!.evidenceRefs).toEqual(["h1", "h2", "h3"]);
    expect(s!.gainSummary).toEqual({ improvedCount: 0, maxPrimaryDelta: -0.01 });
  });

  it("A2: an 'improved' record in the window ⇒ not eligible", () => {
    expect(evaluatePruning({ target: "mem", records: [noGain("h1"), rec("h2", "improved"), noGain("h3")] })).toBeNull();
  });

  it("A3: a positive primary-key delta (neutral label) ⇒ not eligible", () => {
    expect(
      evaluatePruning({ target: "mem", records: [noGain("h1"), rec("h2", "neutral", { healthScore: 0.05 }), noGain("h3")] }),
    ).toBeNull();
  });

  it("A4: fewer than m effect records ⇒ not eligible (never guess)", () => {
    expect(evaluatePruning({ target: "mem", records: [noGain("h1"), noGain("h2")] })).toBeNull();
  });

  it("A5: zero records ⇒ not eligible (ruling R7: left to E2 explore reserve)", () => {
    expect(evaluatePruning({ target: "mem", records: [] })).toBeNull();
  });

  it("A6: records without an effect do not count toward the sample floor", () => {
    expect(evaluatePruning({ target: "mem", records: [noGain("h1"), rec("h2", null), rec("h3", null)] })).toBeNull();
  });

  it("A7: window caps at PRUNE_WINDOW — an old positive gain outside the window does not block", () => {
    const records: PruningRecordView[] = [rec("old", "improved")];
    for (let i = 0; i < PRUNE_WINDOW; i++) records.push(noGain(`n${i}`));
    const s = evaluatePruning({ target: "mem", records });
    expect(s).not.toBeNull();
    expect(s!.window.sampleCount).toBe(PRUNE_WINDOW);
    expect(s!.evidenceRefs).not.toContain("old");
  });

  it("A8: no delta source ⇒ maxPrimaryDelta null (never fabricated)", () => {
    const s = evaluatePruning({ target: "mem", records: [rec("h1", "neutral"), rec("h2", "neutral"), rec("h3", "neutral")] });
    expect(s).not.toBeNull();
    expect(s!.gainSummary).toEqual({ improvedCount: 0, maxPrimaryDelta: null });
  });

  it("A9: isPositiveGain — improved label, positive delta, ε boundary", () => {
    expect(isPositiveGain(rec("a", "improved"))).toBe(true);
    expect(isPositiveGain(rec("b", "neutral", { healthScore: 0.01 }))).toBe(true);
    expect(isPositiveGain(rec("c", "neutral", { healthScore: PRUNE_GAIN_EPS }))).toBe(false); // not > ε
    expect(isPositiveGain(rec("d", "neutral", { healthScore: -0.01 }))).toBe(false);
    expect(isPositiveGain(rec("e", null))).toBe(false);
  });
});

// ── B. audit chain ──────────────────────────────────────────────────────────

describe("E4 — audit chain (self-contained row)", () => {
  it("B1: row keys are exactly {target, component, window, evidenceRefs, gainSummary}", () => {
    const s = evaluatePruning({ target: "cog", records: [noGain("h1"), noGain("h2"), noGain("h3")] })!;
    expect(Object.keys(s).sort()).toEqual(["component", "evidenceRefs", "gainSummary", "target", "window"].sort());
    expect(s.component).toBe(TARGET_TO_COMPONENT.cog);
  });

  it("B2: evidenceRefs are the HistoryStore record ids the judgement rests on", () => {
    const s = evaluatePruning({ target: "rl", records: [noGain("p1"), noGain("p2"), noGain("p3")] })!;
    expect(s.evidenceRefs).toEqual(["p1", "p2", "p3"]);
  });
});

// ── C. suppression + enumeration ────────────────────────────────────────────

describe("E4 — explore-first suppression + evaluatePruningAll", () => {
  it("C1: suppressed target is never suggested (ruling R3)", () => {
    expect(
      evaluatePruning({ target: "mem", records: [noGain("h1"), noGain("h2"), noGain("h3")], suppressed: true }),
    ).toBeNull();
  });

  it("C2: evaluatePruningAll enumerates EVO_TARGETS; suppressed set removes one", () => {
    const map = new Map<EvoTarget, readonly PruningRecordView[]>([
      ["mem", [noGain("m1"), noGain("m2"), noGain("m3")]],
      ["cog", [noGain("c1"), noGain("c2"), noGain("c3")]],
    ]);
    const all = evaluatePruningAll(map);
    expect(all.map((s) => s.target).sort()).toEqual(["cog", "mem"]);
    const suppressed = evaluatePruningAll(map, new Set<EvoTarget>(["mem"]));
    expect(suppressed.map((s) => s.target)).toEqual(["cog"]);
  });
});
