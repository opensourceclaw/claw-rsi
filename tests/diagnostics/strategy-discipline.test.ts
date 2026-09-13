/**
 * claw-rsi v5.7.0 T2-T4 — success-strategy card channel (mem v7.8.0 contract
 * source-lock), six-dim checklist, operator discipline + convergence
 * (design §7 list).
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import {
  toSuccessStrategyCard,
  capCardsPerCycle,
  type SuccessStrategyDiagnosis,
} from "../../src/diagnostics/success_strategy";
import {
  SIX_DIM_KEYS,
  INSUFFICIENT,
  validateSixDim,
  MEM_LIFECYCLE_ALIGNED_FIELDS,
  OPERATOR_VERSION,
  OPERATOR_FILES,
  hashContent,
  assertOperatorIntegrity,
  buildBaseline,
  CONVERGENCE_WINDOW,
  convergeCheck,
} from "../../src/diagnostics/discipline";

const diag: SuccessStrategyDiagnosis = {
  subtype: "procedural",
  applicableWhen: "before deploying a schema change",
  steps: ["run schema validation", "dry-run deploy", "verify contract"],
  outcomeRunId: "pipeline-20260910-ok",
  summary: "validate schema against live env before deploy",
};

describe("T2: success-strategy card channel (mem v7.8.0 contract consumer)", () => {
  it("dual evidence gate: missing either condition → null (no fabrication)", () => {
    expect(toSuccessStrategyCard(diag, { runApproved: false, reportHasSteps: true })).toBeNull();
    expect(toSuccessStrategyCard(diag, { runApproved: true, reportHasSteps: false })).toBeNull();
    expect(toSuccessStrategyCard(diag, { runApproved: true, reportHasSteps: true })).not.toBeNull();
  });

  it("card shape matches the FROZEN mem v7.8.0 §2.3 signature verbatim (source-lock against mem design doc)", () => {
    const card = toSuccessStrategyCard(diag, { runApproved: true, reportHasSteps: true })!;
    expect(card.cardType).toBe("success-strategy");
    expect(card.successStrategy).toEqual({
      subtype: "procedural",
      applicableWhen: "before deploying a schema change",
      steps: ["run schema validation", "dry-run deploy", "verify contract"],
    });
    expect(card.provenance.source).toBe("rsi:v5.7.0:pipeline-20260910-ok");
    // contract source-lock: mem design §2.3 freezes cardType/successStrategy field names
    // vendored 快照——mem docs/ 在 .gitignore 面（clone 依赖仓 ≠ 文件可达，protocol v4.3.2）
    const memDesign = fs.readFileSync(
      new URL("../fixtures/mem-v780-strategy-cards-design.snapshot.md", import.meta.url), "utf8"
    );
    expect(memDesign).toContain("Source: claw-mem/docs/design/v7.8.0-strategy-cards-design.md"); // 来源锚
    expect(memDesign).toContain('cardType?: "error-pattern" | "success-strategy"');
    expect(memDesign).toContain('"procedural" | "strategic" | "tool-usage"');
  });

  it("short resolution is padded with the run anchor (v5.6.0 floor discipline, never dropped)", () => {
    const card = toSuccessStrategyCard(
      { ...diag, summary: "short" },
      { runApproved: true, reportHasSteps: true }
    )!;
    expect(card.resolution.length).toBeGreaterThanOrEqual(20);
    expect(card.resolution).toContain("pipeline-20260910-ok");
  });

  it("dual-side per-cycle cap: error drafts keep priority, success fills the remainder (≤3 total)", () => {
    const errors = [1, 2, 3, 4];
    const success = [10, 11, 12];
    expect(capCardsPerCycle(errors, success)).toEqual({ errorDrafts: [1, 2, 3], successDrafts: [] });
    expect(capCardsPerCycle(errors.slice(0, 2), success)).toEqual({ errorDrafts: [1, 2], successDrafts: [10] });
    expect(capCardsPerCycle([], success)).toEqual({ errorDrafts: [], successDrafts: [10, 11, 12] });
  });
});

describe("T3: six-dimension checklist", () => {
  it("all six keys with values → ok, no insufficient", () => {
    const full = Object.fromEntries(SIX_DIM_KEYS.map((k) => [k, "measured-value"]));
    const v = validateSixDim(full as never);
    expect(v.ok).toBe(true);
    expect(v.missing).toEqual([]);
    expect(v.insufficient).toEqual([]);
  });

  it("missing keys → reject with T3-sixdim-incomplete semantics", () => {
    const partial = { heldOutGain: "+3%", backwardRetention: "12 recalls" } as never;
    const v = validateSixDim(partial);
    expect(v.ok).toBe(false);
    expect(v.missing).toHaveLength(4);
    void INSUFFICIENT;
  });

  it('"insufficient" is legal on every dimension (never guessed)', () => {
    const allInsufficient = Object.fromEntries(SIX_DIM_KEYS.map((k) => [k, INSUFFICIENT]));
    const v = validateSixDim(allInsufficient as never);
    expect(v.ok).toBe(true);
    expect(v.insufficient).toHaveLength(6);
  });

  it("empty-string values count as missing (not present)", () => {
    const withEmpty = { ...Object.fromEntries(SIX_DIM_KEYS.map((k) => [k, "x"])), pathAttribution: "  " } as never;
    expect(validateSixDim(withEmpty).missing).toContain("pathAttribution");
  });

  it("BIDIRECTIONAL source-lock: mem v7.8.0 lifecycle fields named in both design docs", () => {
    // rsi side: this module declares the alignment table
    expect(MEM_LIFECYCLE_ALIGNED_FIELDS).toEqual({
      longitudinalStability: "stableRuns",
      backwardRetention: "backwardRetention",
      pathAttribution: "pathAttribution",
    });
    // mem side: v7.8.0 design §5 freezes the same names (mem implementation locks its code later)
    // vendored 快照——断言读本仓 fixture（同 T2 说明：.gitignore 面变体）
    const memDesign = fs.readFileSync(
      new URL("../fixtures/mem-v780-strategy-cards-design.snapshot.md", import.meta.url), "utf8"
    );
    expect(memDesign).toContain("stableRuns");
    expect(memDesign).toContain("backwardRetention");
    expect(memDesign).toContain("pathAttribution");
    // six-dim ↔ checklist cross-name alignment
    expect(SIX_DIM_KEYS).toContain("longitudinalStability");
    expect(SIX_DIM_KEYS).toContain("backwardRetention");
    expect(SIX_DIM_KEYS).toContain("pathAttribution");
  });
});

describe("T4: operator discipline", () => {
  const contents = Object.fromEntries(OPERATOR_FILES.map((f) => [f, `content-of-${f}`]));
  const baseline = buildBaseline(contents);

  it("integrity: unchanged hashes pass", () => {
    expect(assertOperatorIntegrity(baseline, baseline)).toEqual({ ok: true });
  });

  it("fail-closed: changed operator without approval → rejected with pointing reason", () => {
    const tampered = { ...baseline, [OPERATOR_FILES[0]]: hashContent("tampered") };
    const r = assertOperatorIntegrity(tampered, baseline);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain(OPERATOR_FILES[0]);
    expect(r.reason).toContain(OPERATOR_VERSION);
  });

  it("exemption channel: constitution-approved upgrade admits WITH the reference recorded", () => {
    const upgraded = { ...baseline, [OPERATOR_FILES[1]]: hashContent("approved-new") };
    const r = assertOperatorIntegrity(upgraded, baseline, { ref: "constitution-prop-2026-0913-07" });
    expect(r.ok).toBe(true);
    expect(r.upgraded?.approvalRef).toBe("constitution-prop-2026-0913-07");
    expect(r.upgraded?.changedFiles).toEqual([OPERATOR_FILES[1]]);
    // empty/blank ref is NOT an approval
    expect(assertOperatorIntegrity(upgraded, baseline, { ref: "  " }).ok).toBe(false);
  });
});

describe("T4: convergence-bounded scheduling", () => {
  it("consecutive idle rounds ≥ window → paused; no fixed round count", () => {
    expect(convergeCheck([{ effective: true }, { effective: false }, { effective: false }, { effective: false }]).paused).toBe(true);
    expect(convergeCheck([{ effective: false }, { effective: false }]).paused).toBe(false);
    expect(CONVERGENCE_WINDOW).toBe(3);
  });

  it("last effective round tracked; a new effective output resets the idle streak", () => {
    const s = convergeCheck([{ effective: true }, { effective: false }, { effective: false }, { effective: true }, { effective: false }]);
    expect(s.paused).toBe(false);
    expect(s.lastEffectiveRound).toBe(3);
    expect(s.consecutiveIdleRounds).toBe(1);
  });

  it("all-idle history from round 0 → paused with no lastEffectiveRound", () => {
    const s = convergeCheck([{ effective: false }, { effective: false }, { effective: false }]);
    expect(s.paused).toBe(true);
    expect(s.lastEffectiveRound).toBeUndefined();
  });
});
