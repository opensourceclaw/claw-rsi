import { describe, it, expect } from "vitest";
import * as os from "os";
import * as path from "path";

import { RSILoop } from "../src/rsi_loop";
import { Observer } from "../src/observer";
import { ProposalGenerator } from "../src/evolution/proposal_generator";
import { LEAKAGE_REASON_BENCHMARK } from "../src/evolution/proposal_validator";
import { HistoryStore } from "../src/history-store";
import type { HealthSnapshot } from "../src/observer";
import type { AnalysisReport } from "../src/analyzer";
import type { EvoProposal, EvolveReport } from "../src/evolution/types";

// ── helpers ────────────────────────────────────────────────────────────────

/** Snapshot with three module-labeled metrics, each 0.5 → 3 "tune/medium" candidates. */
function snapshot(): HealthSnapshot {
  return {
    healthScore: 0.5,
    coverageScore: 0.5,
    performanceScore: 0.5,
    sourceLabels: { healthScore: "mem", coverageScore: "cog", performanceScore: "rl" },
  };
}

const ANALYSIS: AnalysisReport = { findings: [], summary: "n/a" };

/** Strip the non-deterministic id + wall-clock createdAt; round floats to 6 dp. */
function shape(report: EvolveReport): Array<Omit<EvoProposal, "id" | "createdAt">> {
  const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
  return report.proposals.map(({ id: _id, createdAt: _createdAt, ...rest }) => ({
    ...rest,
    currentValue: r6(rest.currentValue),
    expectedValue: r6(rest.expectedValue),
  }));
}

/** A candidate whose rationale is bound to a held-out set (Family A leakage). */
function benchmarkProposal(): EvoProposal {
  return {
    id: "leak-1",
    title: "tune mem",
    targetModule: "mem",
    action: "tune",
    currentValue: 0.5,
    expectedValue: 0.575,
    risk: "medium",
    rationale: "Raise mem score by fitting the held-out evaluation set more closely.",
    createdAt: 0,
  };
}

/** Wrap a real generator, prepending a leakage candidate to its (budget-aware) output. */
function withLeakageCandidate(real: ProposalGenerator): ProposalGenerator {
  return {
    generate: (imp, a, s, ctx) => [benchmarkProposal(), ...real.generate(imp, a, s, ctx)],
  } as unknown as ProposalGenerator;
}

const EXP = Math.min(1, 0.5 + 0.5 * 0.15); // same expression the generator uses

// ── A. OFF/OFF byte-lock: evolve output ≡ v6.1.0 golden ────────────────────

describe("RSILoop E2 — OFF/OFF byte-lock", () => {
  it("evolve proposals (id-stripped) deep-equal the v6.1.0 golden", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);

    const rationale = (target: string) =>
      `[${target}] ${target} has 50% improvement potential (stable trend). Action tune targets worst metrics with expected gain of +7.5%.`;

    expect(shape(evolve)).toEqual([
      {
        title: "tune mem",
        targetModule: "mem",
        action: "tune",
        currentValue: 0.5,
        expectedValue: Math.round(EXP * 1e6) / 1e6,
        risk: "medium",
        rationale: rationale("mem"),
      },
      {
        title: "tune cog",
        targetModule: "cog",
        action: "tune",
        currentValue: 0.5,
        expectedValue: Math.round(EXP * 1e6) / 1e6,
        risk: "medium",
        rationale: rationale("cog"),
      },
      {
        title: "tune rl",
        targetModule: "rl",
        action: "tune",
        currentValue: 0.5,
        expectedValue: Math.round(EXP * 1e6) / 1e6,
        risk: "medium",
        rationale: rationale("rl"),
      },
    ]);
  });

  it("OFF/OFF carries no `rejections` key (byte-identical to v6.1.0)", () => {
    const loop = new RSILoop({ observer: new Observer() });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect("rejections" in evolve).toBe(false);
    // the budget flag being off keeps the maxN path even at the horizon
    expect(loop._evolve(snapshot(), ANALYSIS, [], 20).proposals.length).toBe(3);
  });
});

// ── B. four-state matrix (annealingBudget × leakageCritic) ──────────────────

describe("RSILoop E2 — four-state matrix", () => {
  const realOff = () => new ProposalGenerator();
  const realOn = () => new ProposalGenerator({ budget: { enabled: true } });

  it("OFF/OFF ⇒ maxN path, three gates, no rejections key", () => {
    const loop = new RSILoop({ observer: new Observer(), proposalGenerator: realOff() });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.proposals.length).toBe(3);
    expect("rejections" in evolve).toBe(false);
    expect(evolve.auditLog[0]?.validationResult?.gates.map((g) => g.gate)).toEqual([
      "safety",
      "plausibility",
      "governance",
    ]);
  });

  it("ON/OFF ⇒ the RSIConfig flag wires the budget: annealed count shrinks at t=T", () => {
    // self-constructed generator (no injection) — exercises the flag wiring itself
    const loop = new RSILoop({ observer: new Observer(), config: { annealingBudget: true } });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 20);
    expect(evolve.proposals.length).toBe(1); // b_T = b_min = 1
    expect("rejections" in evolve).toBe(false);
    expect(evolve.auditLog[0]?.validationResult?.gates.map((g) => g.gate)).toEqual([
      "safety",
      "plausibility",
      "governance",
    ]);
  });

  it("OFF/ON ⇒ leakage gate first; benchmark candidate rejected + rejections key", () => {
    const loop = new RSILoop({
      observer: new Observer(),
      config: { leakageCritic: true },
      proposalGenerator: withLeakageCandidate(realOff()),
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.proposals.length).toBe(4); // benchmark + 3 clean
    expect(evolve.validated.length).toBe(3);
    expect(evolve.rejections?.length).toBe(1);
    expect(evolve.rejections?.[0]).toEqual({
      proposalId: "leak-1",
      component: "memory",
      hypothesis: benchmarkProposal().rationale,
      gate: "leakage",
      reason: LEAKAGE_REASON_BENCHMARK,
    });
    // gate ordering: the leakage gate is first in the validated candidate's gates
    const clean = evolve.auditLog.find((e) => e.proposalId !== "leak-1");
    expect(clean?.validationResult?.gates[0]?.gate).toBe("leakage");
  });

  it("ON/ON ⇒ annealed count + leakage rejection together", () => {
    const loop = new RSILoop({
      observer: new Observer(),
      config: { annealingBudget: true, leakageCritic: true },
      proposalGenerator: withLeakageCandidate(realOn()),
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 20);
    expect(evolve.proposals.length).toBe(2); // benchmark + 1 clean (b_T = 1)
    expect(evolve.validated.length).toBe(1);
    expect(evolve.rejections?.length).toBe(1);
    expect(evolve.rejections?.[0]?.gate).toBe("leakage");
  });
});

// ── C. zero scoring record for a leakage-rejected candidate (correction A2) ─

describe("RSILoop E2 — leakage rejection carries no score record", () => {
  it("the rejection entry has exactly the 5 structured fields (no scoreDelta)", () => {
    const loop = new RSILoop({
      observer: new Observer(),
      config: { leakageCritic: true },
      proposalGenerator: withLeakageCandidate(new ProposalGenerator()),
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    const rejection = evolve.rejections?.[0];
    expect(rejection).toBeDefined();
    expect(Object.keys(rejection!).sort()).toEqual(
      ["component", "gate", "hypothesis", "proposalId", "reason"].sort(),
    );
    expect("scoreDelta" in rejection!).toBe(false);
    // the rejected candidate is not among the validated set (no baseline/score side-effect)
    expect(evolve.validated.some((p) => p.id === "leak-1")).toBe(false);
  });
});

// ── D. stagnation reserve end-to-end (historyStore as the source) ───────────

describe("RSILoop E2 — stagnation reserve via HistoryStore", () => {
  it("stagnant + unexplored target ⇒ reserve prioritises the unexplored candidate", () => {
    const storePath = path.join(os.tmpdir(), `rsi-e2-history-${Math.random().toString(16).slice(2)}.json`);
    const history = new HistoryStore(storePath);
    // explored = everything but rl; effect null ⇒ progress 0 ⇒ stagnant
    for (const targetModule of ["mem", "cog", "harness", "protocol"] as const) {
      history.record({
        proposalId: `h-${targetModule}`,
        title: `tune ${targetModule}`,
        targetModule,
        action: "tune",
        risk: "low",
        finalStatus: "applied",
        effect: null,
        addedToQueueAt: null,
        appliedAt: null,
        verifiedAt: null,
        recordedAt: 0,
      });
    }

    const gen = new ProposalGenerator({ maxN: 5, budget: { enabled: true, bMax: 10, exploreReserve: 0.2 } });
    const loop = new RSILoop({
      observer: new Observer(),
      config: { annealingBudget: true },
      proposalGenerator: gen,
      historyStore: history,
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);

    expect(evolve.proposals[0]?.targetModule).toBe("rl"); // jumped ahead of mem/cog
    expect(evolve.proposals.some((p) => p.targetModule === "rl")).toBe(true);
  });

  it("no HistoryStore ⇒ no reserve (degrades, never fabricates a source)", () => {
    const gen = new ProposalGenerator({ maxN: 5, budget: { enabled: true, bMax: 10, exploreReserve: 0.2 } });
    const loop = new RSILoop({
      observer: new Observer(),
      config: { annealingBudget: true },
      proposalGenerator: gen,
    });
    const evolve = loop._evolve(snapshot(), ANALYSIS, [], 0);
    expect(evolve.proposals[0]?.targetModule).toBe("mem"); // natural order
  });
});
