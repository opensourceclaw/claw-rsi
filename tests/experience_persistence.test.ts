/**
 * S2 batches 1+3 — persistence, promotion split, verify API, cross-run loop,
 * sandbox-backed evidence and the evidence-export provenance face.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  PATTERN_REVERIFY_NOTICE,
  PatternLibrary,
  patternVerification,
} from "../src/evolution/pattern_library.js";
import { PatternMerger } from "../src/evolution/pattern_merger.js";
import { adaptRunLedgerEntry } from "../src/evolution/run_ledger_adapter.js";
import { mineExperienceCards } from "../src/evolution/experience_miner.js";
import {
  buildReferenceInjection,
  verifyWithSandboxEvidence,
} from "../src/evolution/experience_context.js";
import { buildCycleRecord } from "../src/interop/cycle-evidence.js";
import { appendMeasureRun } from "../src/sandbox/run-ledger.js";
import { patternStorePath } from "../src/evolution/pattern_store.js";
import type { RSICycleResult } from "../src/rsi_loop.js";
import type { ExecutionTrajectory, MinedPattern, OriginRunRef } from "../src/evolution/types.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "s2-persist-"));
}

function origin(runId: string): OriginRunRef {
  return {
    runId,
    ledgerRef: `.devclaw/rsi-measure-runs.json#${runId}`,
    capturedAt: 1_000,
  };
}

function trajectory(over: Partial<ExecutionTrajectory> = {}): ExecutionTrajectory {
  return {
    id: "traj",
    project: "claw-rsi",
    session: "s1",
    stdout: [],
    files: {},
    errors: [],
    config: {},
    timestamp: 1_000,
    ...over,
  };
}

function card(over: Partial<MinedPattern> = {}): MinedPattern {
  return {
    id: "card-1",
    type: "contract",
    content: "contract violation",
    source: "test",
    frequency: 1,
    confidence: 0.9,
    firstSeen: 1,
    lastSeen: 1,
    failureLayer: "contract",
    activationTiming: "pre-interaction",
    verification: "unverified",
    ...over,
  };
}

function ledgerA(): Record<string, unknown> {
  return {
    runId: "run-a",
    ledgerRef: ".devclaw/rsi-measure-runs.json#run-a",
    capturedAt: 1_000,
    project: "claw-rsi",
    session: "s2-spike-a",
    config: { dryRun: false },
    stdout: ["observe: ok", "analyze: 2 findings"],
    files: { "src/a.ts": "export {}" },
    errors: [
      { error: "unknown tool 'deploy-runner'", context: "tool=deploy-runner" },
      { error: "missing required parameter 'pipelineId'", context: "tool=dispatch" },
      { error: "budget exhausted", context: "steps=48" },
    ],
    timestamp: 1_000,
  };
}

function ledgerB(): Record<string, unknown> {
  return {
    runId: "run-b",
    ledgerRef: ".devclaw/rsi-measure-runs.json#run-b",
    capturedAt: 2_000,
    project: "claw-rsi",
    session: "s2-spike-b",
    config: { dryRun: false },
    stdout: ["observe: ok", "analyze: 3 findings"],
    files: { "src/a.ts": "export {}" },
    errors: [
      { error: "unknown tool 'deploy-runner'", context: "tool=deploy-runner" },
      { error: "missing required parameter 'pipelineId'", context: "tool=dispatch" },
      { error: "no known procedure for target 'harness'", context: "skills=empty" },
    ],
    timestamp: 2_000,
  };
}

function seedMeasureRun(workspace: string, proposalId = "p1"): void {
  appendMeasureRun(
    {
      runId: "measure-run-b",
      at: "2026-10-19T00:00:00.000Z",
      proposalId,
      candidateRef: `human:peter:${proposalId}`,
      targetModule: "test",
      command: "stub",
      worktreeSha: "sha",
      before: { failed: 1 },
      after: { failed: 0 },
      delta: { failed: -1 },
      effect: "neutral",
      provenance: "sandbox-measured:measure-run-b worktree sha, not merged",
      contrast: {
        contrastId: "run-b-contrast",
        at: "2026-10-19T00:00:00.000Z",
        proposalId,
        targetModule: "test",
        reference: { name: "reference", runId: "measure-run-b", sha: "sha", metrics: { failed: 1 } },
        candidate: { name: "candidate", runId: "measure-run-b", sha: "sha", metrics: { failed: 0 } },
        differences: [],
        steps: [],
        provenance: "sandbox-measured:measure-run-b worktree sha, not merged",
      },
      outcome: "measured",
      wallClockMs: 1,
    },
    workspace,
  );
}

function ingestRun(library: PatternLibrary, raw: Record<string, unknown>): void {
  const adapted = adaptRunLedgerEntry(raw);
  expect(adapted).not.toBeNull();
  library.ingestCards(mineExperienceCards(adapted!.trajectory, adapted!.origin));
}

describe("S2 — persistence (T-PERSIST)", () => {
  it("reloads 3/3 cards across process boundaries", () => {
    const dir = tmp();
    const storePath = path.join(dir, ".devclaw", "rsi-patterns.json");
    const first = new PatternLibrary({ storagePath: storePath });
    ingestRun(first, ledgerA());
    expect(first.getAll()).toHaveLength(3);

    const reloaded = new PatternLibrary({ storagePath: storePath });
    const shape = (cards: MinedPattern[]) =>
      cards
        .map((entry) => [entry.id, entry.content, entry.frequency, entry.verification])
        .sort();
    expect(shape(reloaded.getAll())).toEqual(shape(first.getAll()));

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("atomic write: a serialization failure leaves the previous file intact and no temp file", () => {
    const dir = tmp();
    const storePath = path.join(dir, ".devclaw", "rsi-patterns.json");
    const library = new PatternLibrary({ storagePath: storePath });
    ingestRun(library, ledgerA());

    const before = fs.readFileSync(storePath, "utf-8");
    // BigInt is not JSON-serializable — forces the staging write to fail.
    (library.getAll()[0] as unknown as Record<string, unknown>).bad = 1n;

    expect(() => library.ingestCards([])).toThrow();
    expect(fs.readFileSync(storePath, "utf-8")).toBe(before);
    const leftovers = fs
      .readdirSync(path.dirname(storePath))
      .filter((name) => name.includes(".tmp-"));
    expect(leftovers).toEqual([]);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("S2 — promotion split (T-SPLIT)", () => {
  it("originRuns alone never promotes; legacy supportingEvidence still does", () => {
    const provenanceOnly = card({ originRuns: [origin("run-a")] });
    expect(patternVerification(provenanceOnly)).toBe("unverified");
    expect(patternVerification(card({ supportingEvidence: ["legacy-evidence"] }))).toBe("verified");
    expect(
      patternVerification(card({ originRuns: [origin("run-a")], verificationEvidence: ["ev"] })),
    ).toBe("verified");
  });
});

describe("S2 — merge keeps provenance + evidence (T-MERGE)", () => {
  it("merger unions originRuns and evidence across runs", () => {
    const merged = new PatternMerger().merge(
      [
        card({
          id: "a",
          originRuns: [origin("run-a")],
          verificationEvidence: ["ev-1"],
          actors: ["TestAgent (Edith)"],
        }),
      ],
      [
        card({
          id: "b",
          originRuns: [origin("run-b")],
          verificationEvidence: ["ev-2"],
          actors: ["CodeAgent (Jarvis)"],
        }),
      ],
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].originRuns?.map((ref) => ref.runId).sort()).toEqual(["run-a", "run-b"]);
    expect(merged[0].verificationEvidence).toEqual(["ev-1", "ev-2"]);
    expect(merged[0].actors).toEqual(["TestAgent (Edith)", "CodeAgent (Jarvis)"]);
    expect(merged[0].verification).toBe("verified");
  });

  it("library ingest keeps evidence and origin runs on recurrence", () => {
    const dir = tmp();
    const library = new PatternLibrary({ storagePath: path.join(dir, "patterns.json") });
    ingestRun(library, ledgerA());
    const contract = library.getAll().find((entry) => entry.failureLayer === "contract")!;
    expect(library.verify(contract.id, "ev-1").status).toBe("verified");

    ingestRun(library, ledgerB());
    const after = library.getAll().find((entry) => entry.failureLayer === "contract")!;
    expect(after.originRuns?.map((ref) => ref.runId).sort()).toEqual(["run-a", "run-b"]);
    expect(after.verificationEvidence).toEqual(["ev-1"]);
    expect(after.verification).toBe("verified");

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("S2 — verify API (T-VERIFY)", () => {
  it("contract/action auto-verify; skill/trajectory require human confirmation", () => {
    const dir = tmp();
    const library = new PatternLibrary({ storagePath: path.join(dir, "patterns.json") });
    library.ingestCards([
      card({ id: "contract", failureLayer: "contract" }),
      card({
        id: "skill",
        type: "skill",
        content: "procedural skill missing",
        failureLayer: "skill",
        activationTiming: "task-conditioning",
      }),
    ]);
    const contract = library.getAll().find((entry) => entry.failureLayer === "contract")!;
    const skill = library.getAll().find((entry) => entry.failureLayer === "skill")!;

    expect(library.verify(contract.id, "ev-contract").status).toBe("verified");

    const blocked = library.verify(skill.id, "ev-skill");
    expect(blocked.status).toBe("requires-human-confirmation");
    expect(blocked.layer).toBe("skill");
    expect(blocked.card?.verification).toBe("unverified");

    const confirmed = library.verify(skill.id, "ev-skill", { humanConfirmed: true });
    expect(confirmed.status).toBe("verified");
    expect(confirmed.card?.verification).toBe("verified");

    expect(() => library.verify(contract.id, "   ")).toThrow(/non-empty/);
    expect(library.verify("missing", "ev").status).toBe("not-found");

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("S2 — cross-run loop (T-LOOP)", () => {
  it("run A cards persist; run B references them; contract promotes on sandbox evidence only", () => {
    const dir = tmp();
    const storePath = patternStorePath(dir);
    const runA = new PatternLibrary({ storagePath: storePath });
    ingestRun(runA, ledgerA());
    expect(runA.getAll()).toHaveLength(3);

    const reloaded = new PatternLibrary({ storagePath: storePath });
    const contract = reloaded.getAll().find((entry) => entry.failureLayer === "contract")!;
    const ref = reloaded.reference(contract.id);
    expect(ref?.notice).toBe(PATTERN_REVERIFY_NOTICE);
    expect(ref?.pattern.verification).toBe("unverified");

    const injected = buildReferenceInjection(reloaded, { layers: ["contract"], limit: 5 });
    expect(injected).toHaveLength(1);
    expect(injected[0].notice).toBe(PATTERN_REVERIFY_NOTICE);
    expect(injected[0].verification).toBe("unverified");

    // Next run arrives: contract/action recur, a skill failure appears.
    ingestRun(reloaded, ledgerB());
    const byLayer = (layer: string) =>
      reloaded.getAll().find((entry) => entry.failureLayer === layer)!;
    expect(byLayer("contract").frequency).toBe(2);
    expect(byLayer("contract").originRuns?.map((r) => r.runId).sort()).toEqual(["run-a", "run-b"]);

    seedMeasureRun(dir, "p1");
    const verified = verifyWithSandboxEvidence(reloaded, contract.id, dir, { proposalId: "p1" });
    expect(verified.status).toBe("verified");
    expect(verified.evidenceRef).toBe("rsi-measure-runs.json#run-b-contrast");

    expect(reloaded.promotable().map((entry) => entry.id)).toEqual([contract.id]);
    expect(byLayer("action").verification).toBe("unverified");
    expect(byLayer("trajectory").verification).toBe("unverified");
    expect(byLayer("skill").verification).toBe("unverified");

    // Heuristic layer promotion needs a human even with sandbox evidence.
    const skill = byLayer("skill");
    expect(
      verifyWithSandboxEvidence(reloaded, skill.id, dir, { proposalId: "p1" }).status,
    ).toBe("requires-human-confirmation");
    expect(
      verifyWithSandboxEvidence(reloaded, skill.id, dir, {
        proposalId: "p1",
        humanConfirmed: true,
      }).status,
    ).toBe("verified");

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("no measured contrast ⇒ no-evidence, no promotion and no fabricated ref", () => {
    const dir = tmp();
    const storePath = patternStorePath(dir);
    const library = new PatternLibrary({ storagePath: storePath });
    ingestRun(library, ledgerA());
    const contract = library.getAll().find((entry) => entry.failureLayer === "contract")!;

    const result = verifyWithSandboxEvidence(library, contract.id, dir, { proposalId: "p1" });
    expect(result.status).toBe("no-evidence");
    expect(result.evidenceRef).toBeUndefined();
    expect(library.getAll().find((entry) => entry.id === contract.id)!.verification).toBe(
      "unverified",
    );

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("S2 — evidenceExport provenance face", () => {
  const cycle: RSICycleResult = {
    success: true,
    stageFailed: null,
    snapshot: null,
    analysis: null,
    proposals: [],
    applied: [],
    rejected: [],
    evolve: null,
    message: "test",
  };

  it("attaches persisted card provenance when enabled; absent otherwise", () => {
    const dir = tmp();
    const storePath = patternStorePath(dir);
    const library = new PatternLibrary({ storagePath: storePath });
    ingestRun(library, ledgerA());

    const withCards = buildCycleRecord({
      workspace: dir,
      cycle,
      stamp: "s2-1",
      window: { from: 0, to: 1 },
      includeExperienceCards: true,
    });
    expect(withCards.experienceCards).toHaveLength(3);
    expect(withCards.experienceCards?.[0].originRuns[0].runId).toBe("run-a");
    expect(withCards.experienceCards?.every((entry) => entry.verification === "unverified")).toBe(
      true,
    );

    const without = buildCycleRecord({
      workspace: dir,
      cycle,
      stamp: "s2-2",
      window: { from: 0, to: 1 },
    });
    expect("experienceCards" in without).toBe(false);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});
