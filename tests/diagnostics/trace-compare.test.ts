/**
 * claw-rsi v5.7.0 T1 — state-level trace rebuild + first divergence + dual
 * gates (design §7 list, trace group). Fixtures use registry substages;
 * outcome is always caller-supplied (rsi never judges).
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import {
  rebuildTrace,
  findFirstDivergence,
  buildRootCauseTrigger,
  passesQualityGate,
  evaluatePerformanceGate,
  assignHeldOut,
  TRACE_REFERENCE_ABSENT,
  SUBSTAGE_ORDER,
} from "../../src/diagnostics/trace_compare";
import type { RunTrace } from "../../src/diagnostics/trace_compare";

const T0 = 1_700_000_000_000;

function trace(runId: string, outcome: "passed" | "failed", steps: Array<[string, boolean?]>): RunTrace {
  return {
    runId,
    outcome,
    steps: steps.map(([substage, gatePassed], i) => ({
      substage,
      at: T0 + i * 1000,
      ...(gatePassed !== undefined ? { gatePassed } : {}),
    })),
    sourceFiles: [],
  };
}

const PASSED: RunTrace = trace("ref-1", "passed", [
  ["requirements", true], ["architecture", true], ["implementation"], ["unit-test", true], ["acceptance", true],
]);

describe("rebuildTrace", () => {
  it("pipeline-state subStageHistory → RunTrace (steps + at + gatePassed, provenance)", () => {
    const t = rebuildTrace("p-1", "failed", {
      pipelineState: {
        subStageHistory: [
          { from: "", to: "requirements", timestamp: T0, gatePassed: true },
          { from: "requirements", to: "implementation", timestamp: T0 + 5 },
        ],
      },
      reportPaths: ["reports/r1.md"],
    });
    expect(t).not.toBeNull();
    expect(t!.runId).toBe("p-1");
    expect(t!.outcome).toBe("failed"); // caller-supplied, passthrough
    expect(t!.steps).toEqual([
      { substage: "requirements", at: T0, gatePassed: true },
      { substage: "implementation", at: T0 + 5 },
    ]);
    expect(t!.sourceFiles).toEqual(["reports/r1.md"]);
  });

  it("missing/empty subStageHistory → null (degrade, never synthesized)", () => {
    expect(rebuildTrace("p", "failed", { pipelineState: {} })).toBeNull();
    expect(rebuildTrace("p", "failed", { pipelineState: { subStageHistory: [] } })).toBeNull();
    expect(rebuildTrace("p", "failed", {})).toBeNull();
  });

  it("bad entries are skipped; outcome is passthrough even when contradicted by gates", () => {
    const t = rebuildTrace("p", "passed", {
      pipelineState: { subStageHistory: [{ from: "x", to: "" }, { to: "unit-test", timestamp: 1 }] },
    });
    expect(t!.steps).toHaveLength(1);
    expect(t!.outcome).toBe("passed");
  });
});

describe("findFirstDivergence (three classes + honest isomorphism)", () => {
  it("step-missing: failed run lacks acceptance → diverged at acceptance", () => {
    const failed = trace("f-1", "failed", [["requirements", true], ["architecture", true], ["implementation"]]);
    const d = findFirstDivergence(failed, PASSED);
    expect(d!.divergedAt).toBe("unit-test"); // first missing step in registry order
    expect(d!.kind).toBe("step-missing");
    expect(d!.referenceStep?.substage).toBe("unit-test");
    expect(d!.failedStep).toBeUndefined();
  });

  it("gate-differ: same step, different gatePassed", () => {
    const failed = trace("f-2", "failed", [
      ["requirements", true], ["architecture", false], ["implementation"], ["unit-test", true], ["acceptance", true],
    ]);
    const d = findFirstDivergence(failed, PASSED);
    expect(d!.kind).toBe("gate-differ");
    expect(d!.divergedAt).toBe("architecture");
    expect(d!.failedStep?.gatePassed).toBe(false);
    expect(d!.referenceStep?.gatePassed).toBe(true);
  });

  it("order-differ: same step set, different sequence", () => {
    const failed = trace("f-3", "failed", [
      ["architecture", true], ["requirements", true], ["implementation"], ["unit-test", true], ["acceptance", true],
    ]);
    const d = findFirstDivergence(failed, PASSED);
    expect(d!.kind).toBe("order-differ");
    expect(d!.divergedAt).toBe("architecture");
  });

  it("isomorphic runs → null (honest empty, no invented causes)", () => {
    expect(findFirstDivergence(PASSED, trace("ref-2", "passed", PASSED.steps.map((s) => [s.substage, s.gatePassed] as [string, boolean?])))).toBeNull();
  });

  it("unregistered names trail after the registry (26 registry + custom)", () => {
    const a = trace("a", "failed", [["custom-step"], ["unit-test", true]]);
    const b = trace("b", "passed", [["unit-test", true], ["custom-step"]]);
    const d = findFirstDivergence(a, b);
    expect(d!.kind).toBe("order-differ");
    expect(SUBSTAGE_ORDER).not.toContain("custom-step");
  });
});

describe("root-cause trigger upgrade (ruling #1 wording boundary)", () => {
  it("trigger carries step anchor + reference anchor + state-level disclaimer", () => {
    const failed = trace("f-1", "failed", [["requirements", true], ["architecture", false]]);
    const d = findFirstDivergence(failed, PASSED)!;
    const trigger = buildRootCauseTrigger(d, "ref-1", "arch gate failed on metric x");
    expect(trigger).toContain("architecture 步骤后出现差异");
    expect(trigger).toContain("run ref-1");
    expect(trigger).toContain("state-level first-divergence");
    expect(trigger).toContain("arch gate failed on metric x");
  });
});

describe("dual gates (design §2.2)", () => {
  it("quality gate: reference resolution leaking into context → REJECT", () => {
    const r = passesQualityGate("we should just reuse: approved-fix-abc", "approved-fix-abc");
    expect(r).toEqual({ ok: false, reason: "leak" });
  });

  it("quality gate: clean short context passes untouched", () => {
    const r = passesQualityGate("divergence at architecture, gate differ", "approved-fix-abc");
    expect(r).toEqual({ ok: true, context: "divergence at architecture, gate differ" });
  });

  it("quality gate: bloat truncation keeps prefix and marks the cut", () => {
    const big = "x".repeat(5000);
    const r = passesQualityGate(big, "nope");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.context.length).toBeLessThan(5100);
      expect(r.context).toContain("[truncated");
    }
  });

  it("performance gate: off → never enabled; no baseline → not enabled; non-degrading rate → enabled", () => {
    expect(evaluatePerformanceGate(false, { avoided: 9, hits: 1 }, { avoided: 1, hits: 1 })).toBe(false);
    expect(evaluatePerformanceGate(true, { avoided: 9, hits: 1 })).toBe(false);
    expect(evaluatePerformanceGate(true, { avoided: 0, hits: 0 }, { avoided: 5, hits: 5 })).toBe(false);
    expect(evaluatePerformanceGate(true, { avoided: 8, hits: 2 }, { avoided: 5, hits: 5 })).toBe(true); // 0.8 >= 0.5
    expect(evaluatePerformanceGate(true, { avoided: 1, hits: 9 }, { avoided: 5, hits: 5 })).toBe(false); // 0.1 < 0.5
  });

  it("held-out assignment is reproducible and roughly 20%", () => {
    expect(assignHeldOut("seed-1")).toBe(assignHeldOut("seed-1"));
    const held = Array.from({ length: 100 }, (_, i) => assignHeldOut(`card-${i}`)).filter(Boolean).length;
    expect(held).toBeGreaterThanOrEqual(10);
    expect(held).toBeLessThanOrEqual(35);
  });

  it("degradation marker constant exists (main-path warn, measured reality)", () => {
    expect(TRACE_REFERENCE_ABSENT).toBe("trace-reference-absent");
  });
});
