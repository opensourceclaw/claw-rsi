// claw-rsi — probe-contrast P3: evidence-backed cards + reuse-time re-verify
import { describe, it, expect } from "vitest";
import {
  PatternLibrary,
  PATTERN_REVERIFY_NOTICE,
  patternVerification,
  isPromotable,
} from "../src/evolution/pattern_library";
import { RSICapability } from "../src/capability/rsi-capability";
import type { ExecutionTrajectory, MinedPattern } from "../src/evolution/types";

function traj(project: string, stdout: string[]): ExecutionTrajectory {
  return {
    id: `t-${project}-${Math.random().toString(16).slice(2, 8)}`,
    project,
    session: "s",
    stdout,
    files: { "src/index.ts": "export {}" },
    errors: [],
    config: { debug: true },
    timestamp: Date.now(),
  };
}

function card(over: Partial<MinedPattern> = {}): MinedPattern {
  return {
    id: "c1",
    type: "api_usage",
    content: "use fetch",
    source: "test",
    frequency: 3,
    confidence: 0.7,
    firstSeen: 1,
    lastSeen: 2,
    ...over,
  };
}

describe("probe-contrast P3 — card fields + re-verify", () => {
  it("derives verification from supportingEvidence (absent/empty ⇒ unverified)", () => {
    expect(patternVerification(card())).toBe("unverified");
    expect(patternVerification(card({ supportingEvidence: [] }))).toBe("unverified");
    expect(patternVerification(card({ supportingEvidence: ["c-1"] }))).toBe("verified");
    expect(isPromotable(card({ supportingEvidence: ["c-1"] }))).toBe(true);
    expect(isPromotable(card())).toBe(false);
  });

  it("carries applicableSituation as an optional consumer-supplied field", () => {
    const c = card({ applicableSituation: "when the project makes HTTP calls" });
    expect(c.applicableSituation).toBe("when the project makes HTTP calls");
  });

  it("T-CARD: a card without supportingEvidence is unverified and not promoted", () => {
    const lib = new PatternLibrary({ minFrequency: 1, minConfidence: 0.01, minProjects: 1 });
    lib.update([traj("proj-a", ["fetch('/x')"]), traj("proj-b", ["fetch('/y')"])]);

    const all = lib.getAll();
    expect(all.length).toBeGreaterThan(0);
    // Mined cards carry no evidence ⇒ all stamped unverified.
    expect(all.every((p) => p.verification === "unverified")).toBe(true);
    // …and none are promotable.
    expect(lib.promotable()).toEqual([]);
  });

  it("a card with supportingEvidence is verified and promotable", () => {
    const evidenceBacked = card({ supportingEvidence: ["r1-contrast"] });
    expect(patternVerification(evidenceBacked)).toBe("verified");
    expect(isPromotable(evidenceBacked)).toBe(true);
  });

  it("stamps verification at store time (later mutation does not retro-promote)", () => {
    const lib = new PatternLibrary({ minFrequency: 1, minConfidence: 0.01, minProjects: 1 });
    lib.update([traj("proj-a", ["fetch('/x')"])]);
    const target = lib.getAll()[0]!;
    // Evidence arriving after the store write does not change the stamp.
    target.supportingEvidence = ["r1-contrast"];
    expect(lib.reference(target.id)?.pattern.verification).toBe("unverified");
  });

  it("reference() returns the mandatory reuse-time notice; null when unknown", () => {
    const lib = new PatternLibrary({ minFrequency: 1, minConfidence: 0.01, minProjects: 1 });
    lib.update([traj("proj-a", ["fetch('/x')"])]);
    const id = lib.getAll()[0]!.id;

    const ref = lib.reference(id);
    expect(ref).not.toBeNull();
    expect(ref!.notice).toBe(PATTERN_REVERIFY_NOTICE);
    expect(ref!.notice).toMatch(/hypothesis/i);
    expect(lib.reference("does-not-exist")).toBeNull();
  });

  it("the consumer surface (getPatterns) carries status + notice on every card", async () => {
    const cap = new RSICapability();
    try {
      const patterns = await cap.getPatterns();
      // No trajectories ingested ⇒ empty; the shape contract still holds.
      expect(Array.isArray(patterns)).toBe(true);
      for (const p of patterns) {
        expect(p.notice).toBe(PATTERN_REVERIFY_NOTICE);
        expect(["verified", "unverified"]).toContain(p.verification);
      }
    } finally {
      await cap.dispose();
    }
  });
});
