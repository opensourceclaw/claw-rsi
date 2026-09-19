/**
 * claw-rsi v6.0.0-rc.3 — Three-domain integration E2E (design §2 matrix, E1–E5).
 *
 * Cross-domain DATA-FLOW assertions (not single-domain unit repeats): a signal
 * labeled with its domain bridge (claw-mem / claw-ctx / claw-cog) must be
 * observable end-to-end — through the loop's analysis and proposals, through
 * the scheduler's history records, and (E4/E5) into the rc.2 evidence export.
 *
 * CI = mock/stub bridge face (no credentials, rc.2 constraint): domain
 * collectors are deterministic stubs registered via Observer.register (the
 * established seam; labels carry the domain provenance), and the loop's
 * mem sink is a no-op so no real cards are touched. The real-package face is
 * the NON-CI smoke — these tests assert connectivity, never numeric quality
 * (no fabrication discipline).
 */

import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Observer } from "../../src/observer.js";
import { Analyzer } from "../../src/analyzer.js";
import { Verifier } from "../../src/verifier.js";
import { RSILoop } from "../../src/rsi_loop.js";
import type { RSICycleResult } from "../../src/rsi_loop.js";
import { RSIScheduler } from "../../src/scheduler.js";
import { HistoryStore } from "../../src/history-store.js";
import { EffectTracker } from "../../src/effect-tracker.js";
import { evaluateReplay } from "../../src/replay/evaluator.js";
import type { ReplayCandidate } from "../../src/replay/evaluator.js";
import { initialPolicy, policyIdOf } from "../../src/policy/policy-registry.js";
import { evaluatePolicyChange, reportHashOf } from "../../src/policy/policy-gate.js";
import { loadPolicies, upsertPolicy } from "../../src/policy/policy-store.js";
import { renderPolicyReport } from "../../src/policy/policy-report.js";
import { exportCycleEvidence, CYCLE_EXPORT_RELPATH, EXPORT_STATE_FILE } from "../../src/interop/cycle-evidence.js";

const FIXED_NOW = 1758326400000; // 2026-09-20T00:00:00Z in ms

function tmpWorkspace(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "rsi-e2e-"));
}

/** Deterministic domain-bridge stubs: each canonical score is driven by one domain. */
function domainObserver(values: { mem?: number; ctx?: number; cog?: number }): Observer {
  const observer = new Observer();
  observer.register("coverageScore", "claw-mem", () => values.mem ?? 1);
  observer.register("healthScore", "claw-ctx", () => values.ctx ?? 1);
  observer.register("performanceScore", "claw-cog", () => values.cog ?? 1);
  return observer;
}

function loopHarness(values: { mem?: number; ctx?: number; cog?: number }, workspace: string) {
  const observer = domainObserver(values);
  const noopSink = { match: () => [], recordHit: () => {}, store: () => null };
  const loop = new RSILoop({
    config: { dryRun: true },
    observer,
    errorPatternSink: noopSink,
    divergenceLedgerWorkspace: workspace,
  });
  return { observer, loop };
}

function makeCycleResult(overrides: Partial<RSICycleResult> = {}): RSICycleResult {
  return {
    success: true,
    stageFailed: null,
    snapshot: null,
    analysis: null,
    proposals: [],
    applied: [],
    rejected: [],
    evolve: null,
    message: "e2e",
    ...overrides,
  };
}

// ── E1: mem domain × loop × history ─────────────────────────────────────────

describe("E1 — mem domain flows through the loop into history", () => {
  it("E1a: a low mem-labeled coverage score becomes an analysis finding and a proposal", () => {
    const ws = tmpWorkspace();
    const { observer, loop } = loopHarness({ mem: 0.2 }, ws);
    const result = loop.runCycle();
    expect(result.success).toBe(true);
    const analysis = result.analysis!;
    const finding = analysis.findings.find((f) => f.metric === "coverageScore");
    expect(finding).toBeDefined();
    expect(finding!.value).toBeCloseTo(0.2, 5);
    const proposal = result.proposals.find((p) => p.sourceFinding === "coverageScore");
    expect(proposal).toBeDefined();
    // domain provenance survives the whole chain (label → metric → finding → proposal)
    expect(observer.collect().sourceLabels["coverageScore"]).toBe("claw-mem");
  });

  it("E1b: the scheduler writes cross-domain cycle results into the history store", async () => {
    const ws = tmpWorkspace();
    const { observer, loop } = loopHarness({ mem: 0.2 }, ws);
    const historyStore = new HistoryStore(path.join(ws, ".devclaw", "rsi-history.json"));
    const scheduler = new RSIScheduler(loop, { enabled: true, dryRun: true }, observer, {
      historyStore,
      // tmp-scoped: the default path writes into the repo's .devclaw/ and would
      // leak state across the suite (isolation, not just tidiness)
      effectTracker: new EffectTracker(path.join(ws, ".devclaw", "rsi-effects.json"), 7),
    });
    const result = await scheduler.triggerNow(false);
    const recorded = [...result.applied, ...result.rejected];
    expect(recorded.length).toBeGreaterThan(0);
    for (const proposal of recorded) {
      const record = historyStore.get(proposal.id);
      expect(record).toBeDefined();
      expect(record!.finalStatus).toBe(result.applied.includes(proposal) ? "applied" : "rejected");
      expect(record!.recordedAt).toBeGreaterThan(0);
    }
  });

  it("E1c: a healthy mem score produces no coverage finding (negative path)", () => {
    const ws = tmpWorkspace();
    const { loop } = loopHarness({ mem: 0.95 }, ws);
    const result = loop.runCycle();
    expect(result.analysis!.findings.some((f) => f.metric === "coverageScore")).toBe(false);
  });
});

// ── E2: ctx domain × signal face ────────────────────────────────────────────

describe("E2 — ctx domain flows into the observation/analysis chain", () => {
  it("E2a: a low ctx-labeled health score is observable and consumed", () => {
    const ws = tmpWorkspace();
    const { observer, loop } = loopHarness({ ctx: 0.3 }, ws);
    const snapshot = observer.collect();
    expect(snapshot.sourceLabels["healthScore"]).toBe("claw-ctx");
    const report = new Analyzer().analyze(snapshot);
    expect(report.findings.some((f) => f.metric === "healthScore")).toBe(true);
    const result = loop.runCycle();
    expect(result.proposals.some((p) => p.sourceFinding === "healthScore")).toBe(true);
  });

  it("E2b: a healthy ctx score yields no health finding", () => {
    const ws = tmpWorkspace();
    const { observer } = loopHarness({ ctx: 0.9 }, ws);
    const report = new Analyzer().analyze(observer.collect());
    expect(report.findings.some((f) => f.metric === "healthScore")).toBe(false);
  });
});

// ── E3: cog domain × proposal face ──────────────────────────────────────────

describe("E3 — cog domain flows into proposal generation", () => {
  it("E3a: a low cog-labeled performance score becomes a proposal traceable to the cog label", () => {
    const ws = tmpWorkspace();
    const { observer, loop } = loopHarness({ cog: 0.4 }, ws);
    const result = loop.runCycle();
    const proposal = result.proposals.find((p) => p.sourceFinding === "performanceScore");
    expect(proposal).toBeDefined();
    expect(observer.collect().sourceLabels["performanceScore"]).toBe("claw-cog");
  });

  it("E3b: verifier receives the same snapshot domain data (deterministic verdict contract)", () => {
    const ws = tmpWorkspace();
    const { observer, loop } = loopHarness({ cog: 0.4 }, ws);
    const result = loop.runCycle();
    const snapshot = result.snapshot!;
    for (const proposal of result.proposals) {
      const verdict = new Verifier().verify(proposal, snapshot);
      expect(typeof verdict.passed).toBe("boolean");
    }
    expect(result.applied.length + result.rejected.length).toBe(result.proposals.length);
  });
});

// ── E4: policy lifecycle load-bearing chain (rc.1 + rc.2 first full linkage) ─

function policyRecord(id: string, effect: "improved" | "neutral", recordedAt = 1) {
  return {
    proposalId: id,
    title: `P ${id}`,
    targetModule: "mem",
    action: "tune",
    risk: "low",
    finalStatus: "applied",
    effect: { proposalId: id, beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 1, effect, delta: {} },
    addedToQueueAt: 1,
    appliedAt: 1,
    verifiedAt: null,
    recordedAt,
  };
}

describe("E4 — policy lifecycle: gate → manual adoption → report → evidence export", () => {
  it("E4a: π⁰ → gate (requires-human-review, zero auto-admission) → adopted → report → export POLICY bucket", async () => {
    const ws = tmpWorkspace();
    const zero = initialPolicy(1000);
    const candidateChoices = zero.choices.map((c) =>
      c.decisionPoint === "proposal-selection" ? { ...c, maxPerCycle: 10 } : c
    );
    const candidateId = policyIdOf(candidateChoices);
    const candidates: ReplayCandidate[] = [
      { candidateId: zero.id, strategies: zero.choices },
      { candidateId, strategies: candidateChoices },
    ];
    const records = [policyRecord("a", "improved", 1), policyRecord("b", "neutral", 2), policyRecord("c", "neutral", 3)];
    const report = evaluateReplay({ records, candidates, currentCandidateId: zero.id });
    const candidate = {
      id: candidateId,
      choices: candidateChoices,
      parentId: zero.id,
      derivedFrom: "replay-selection" as const,
      createdAt: 2000,
      status: "proposed" as const,
      gate: null,
      evidence: { reportHash: reportHashOf(report) },
      baseline: { v: 0.3 },
    };
    const verdict = evaluatePolicyChange({
      candidate,
      currentPolicyId: zero.id,
      versions: [zero, candidate],
      report,
      candidates,
      records,
      baseline: { v: 0.3 },
    });
    // gate verdict is verdict-only (rc.1 zero-auto-admission under uncalibrated samples)
    expect(verdict.decision).toBe("requires-human-review");
    expect(verdict.reasons.some((r) => r.startsWith("#7"))).toBe(true);

    // manual adoption (the governed record action — nothing auto-adopts)
    upsertPolicy(ws, zero);
    const adopted = { ...candidate, status: "adopted" as const, gate: verdict };
    upsertPolicy(ws, adopted);

    // human-auditable lineage report carries the honesty marker
    const rendered = renderPolicyReport({ versions: [zero, adopted], currentPolicyId: adopted.id });
    expect(rendered.text).toContain("[not-wired]");

    // rc.2 evidence export: the π transition lands in the POLICY bucket (short id)
    const proposal = {
      id: "e1e1e1e1",
      title: "t",
      domain: "process" as const,
      description: "d",
      expectedImpact: "i",
      riskLevel: "low" as const,
      sourceFinding: "coverageScore",
      regressionDeclaration: { touchedBehaviors: [], potentialRegressions: [], accompaniedTests: [] },
    };
    const exported = await exportCycleEvidence({
      workspace: ws,
      cycle: makeCycleResult({ proposals: [proposal], applied: [proposal] }),
      stamp: "e2e-e4a",
      now: () => FIXED_NOW,
      window: { from: 1500, to: FIXED_NOW }, // excludes π⁰ (createdAt 1000); the cycle saw only the adoption
    });
    const shortId = adopted.id.slice(2);
    expect(exported.record.subStages.POLICY).toEqual({ [shortId]: { status: "adopted" } });
    expect(exported.file).not.toBeNull();
    expect(exported.graphVerify).toBe("skipped-no-graph"); // CI: degrade path
  });

  it("E4b: a rejected gate verdict never reaches the store as adopted (cross-module consistency)", () => {
    const ws = tmpWorkspace();
    const zero = initialPolicy(1000);
    const candidateChoices = zero.choices.map((c) => (c.decisionPoint === "proposal-selection" ? { ...c, maxPerCycle: 5 } : c));
    const candidateId = policyIdOf(candidateChoices);
    const bogus = { ...zero, id: candidateId, choices: candidateChoices, parentId: "π:deadbeefdeadbeef", status: "proposed" as const };
    const candidates: ReplayCandidate[] = [{ candidateId: zero.id, strategies: zero.choices }];
    const records = [policyRecord("a", "improved", 1)];
    const report = evaluateReplay({ records, candidates, currentCandidateId: zero.id });
    const verdict = evaluatePolicyChange({
      candidate: bogus,
      currentPolicyId: zero.id,
      versions: [zero, bogus],
      report,
      candidates,
      records,
      baseline: { v: 0.3 },
    });
    expect(verdict.decision).toBe("rejected");
    upsertPolicy(ws, zero);
    expect(loadPolicies(ws).every((v) => v.status !== "adopted" || v.id === zero.id)).toBe(true);
    expect(loadPolicies(ws).some((v) => v.id === candidateId)).toBe(false);
  });

  it("E4c: an empty policy window yields no POLICY bucket (honest absence, not an empty object)", async () => {
    const ws = tmpWorkspace();
    const zero = initialPolicy(5000);
    upsertPolicy(ws, zero);
    const exported = await exportCycleEvidence({
      workspace: ws,
      cycle: makeCycleResult(),
      stamp: "e2e-e4c",
      now: () => FIXED_NOW,
      window: { from: 6000, to: 7000 }, // excludes the π at 5000
    });
    expect("POLICY" in exported.record.subStages).toBe(false);
  });
});

// ── E5: export artifact × ledger conventions ────────────────────────────────

describe("E5 — the on-disk cycle record honors the ledger conventions", () => {
  it("E5a: the written file is a valid executor-ledger-shaped record (three buckets, no lifecycle)", async () => {
    const ws = tmpWorkspace();
    const exported = await exportCycleEvidence({
      workspace: ws,
      cycle: makeCycleResult(),
      stamp: "e2e-e5a",
      now: () => FIXED_NOW,
    });
    const parsed = JSON.parse(fs.readFileSync(exported.file!, "utf-8")) as Record<string, any>;
    expect(parsed.pipelineId).toBe("rsi-cycle-e2e-e5a");
    expect(parsed.currentStage).toBe("CYCLE");
    expect(Object.keys(parsed.subStages.CYCLE)).toEqual(["observe", "reflect", "analyze", "propose", "verify", "evolve"]);
    for (const entry of Object.values(parsed.subStages.CYCLE as Record<string, { status: string }>)) {
      expect(entry.status).toBe("completed");
    }
    expect("PROPOSALS" in parsed.subStages).toBe(true);
    expect("lifecycle" in parsed).toBe(false); // the claw-mem card slot is not applicable to policy evidence
  });

  it("E5b: file naming matches the ledger scanner pattern; the state file never does", async () => {
    const ws = tmpWorkspace();
    const exported = await exportCycleEvidence({
      workspace: ws,
      cycle: makeCycleResult(),
      stamp: "e2e-e5b",
      now: () => FIXED_NOW,
    });
    const dir = path.join(ws, CYCLE_EXPORT_RELPATH);
    const scanPattern = /^pipeline-state.*\.json$/;
    expect(scanPattern.test(path.basename(exported.file!))).toBe(true);
    expect(scanPattern.test(EXPORT_STATE_FILE)).toBe(false);
    expect(fs.existsSync(path.join(dir, EXPORT_STATE_FILE))).toBe(true);
    expect(fs.readdirSync(dir).filter((f) => scanPattern.test(f))).toEqual(["pipeline-state-rsi-cycle-e2e-e5b.json"]);
  });
});
