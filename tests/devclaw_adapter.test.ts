/**
 * devclaw-pipeline bridge — mapping table, derived trajectory, batch idempotency
 * and drift false-positive guards.
 */

import { describe, it, expect } from "vitest";
import {
  DEVCLAW_FIELD_MAP,
  buildDevclawImportBatch,
  devclawStateToTrajectory,
  devclawTrajectoryGap,
  runLedgerToPipelineState,
} from "../src/interop/devclaw_adapter.js";
import { monitorTrajectory } from "../src/diagnostics/trajectory_monitor.js";
import { detectBehaviorDrift } from "../src/diagnostics/behavior_drift.js";
import type { MeasureRunEntry } from "../src/sandbox/run-ledger.js";

const runEntry = (over: Partial<MeasureRunEntry> = {}): MeasureRunEntry => ({
  runId: "run-1",
  at: "2026-10-20T00:00:00.000Z",
  proposalId: "p1",
  candidateRef: "human:peter:p1",
  targetModule: "test",
  command: "stub",
  worktreeSha: "sha",
  before: { failed: 1 },
  after: { failed: 0 },
  delta: { failed: -1 },
  effect: "neutral",
  provenance: "sandbox-measured:run-1 worktree sha, not merged",
  outcome: "measured",
  wallClockMs: 1,
  ...over,
});

const devclawState = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  pipelineId: "devclaw-v10.5.0",
  version: "10.5.0",
  pipelineType: "fix",
  currentStage: "RELEASE",
  currentSubStage: "github-release",
  stages: { PLAN: { status: "completed" }, RELEASE: { status: "in_progress" } },
  repoIdentity: ["devclaw"],
  startedAt: "2026-10-18T17:03:00+08:00",
  ...over,
});

describe("devclaw — field mapping", () => {
  it("maps a claw-rsi run ledger entry to a devclaw pipeline-state", () => {
    const state = runLedgerToPipelineState(runEntry(), { version: "6.10.0" });
    expect(state).toMatchObject({
      pipelineId: "rsi-run-1",
      version: "6.10.0",
      pipelineType: "measure",
      currentStage: "CYCLE",
      currentSubStage: "measured",
      stages: { CYCLE: { status: "completed" } },
      repoIdentity: ["claw-rsi"],
    });
    expect(state._adapter).toMatchObject({ source: "claw-rsi", runId: "run-1", proposalId: "p1" });
    // The graph importer needs stages, not execution-log fields.
    expect("stdout" in state).toBe(false);
    expect("files" in state).toBe(false);
    expect("errors" in state).toBe(false);
    expect("config" in state).toBe(false);
  });

  it("maps a failed outcome to a failed CYCLE stage", () => {
    const state = runLedgerToPipelineState(runEntry({ outcome: "failed" }));
    expect(state.stages).toEqual({ CYCLE: { status: "failed" } });
    expect(state.currentSubStage).toBe("failed");
  });

  it("the mapping table documents both directions", () => {
    expect(DEVCLAW_FIELD_MAP.length).toBeGreaterThanOrEqual(7);
    expect(DEVCLAW_FIELD_MAP.some((entry) => entry.to.includes("stdout"))).toBe(true);
    expect(DEVCLAW_FIELD_MAP.some((entry) => entry.from.includes("outcome"))).toBe(true);
  });
});

describe("devclaw — pipeline-state → ExecutionTrajectory", () => {
  it("strict mode requires all four raw fields", () => {
    const full = devclawState({
      stdout: ["observe: ok"],
      files: { "src/a.ts": "export {}" },
      errors: [],
      config: { dryRun: false },
      updatedAt: 1_000,
    });
    const mapped = devclawStateToTrajectory(full, { mode: "strict" });
    expect(mapped).not.toBeNull();
    expect(mapped!.gap.missing).toEqual([]);
    expect(mapped!.trajectory.stdout).toEqual(["observe: ok"]);
    expect(mapped!.trajectory.files).toEqual({ "src/a.ts": "export {}" });
    expect(mapped!.trajectory.timestamp).toBe(1_000);

    expect(devclawStateToTrajectory(devclawState(), { mode: "strict" })).toBeNull();
  });

  it("derived mode maps recorded stages and leaves absent fields explicitly empty", () => {
    const mapped = devclawStateToTrajectory(devclawState());
    expect(mapped).not.toBeNull();
    expect(mapped!.mode).toBe("derived");
    expect(mapped!.trajectory.stdout).toEqual([
      "stage PLAN: completed",
      "stage RELEASE: in_progress",
    ]);
    expect(mapped!.trajectory.errors).toEqual([]);
    expect(mapped!.trajectory.files).toEqual({});
    expect(mapped!.gap.missing).toEqual(["stdout", "files", "errors", "config"]);
    expect(mapped!.trajectory.config).toMatchObject({
      pipelineId: "devclaw-v10.5.0",
      version: "10.5.0",
      pipelineType: "fix",
      adapter: "devclaw-pipeline",
    });
    // startedAt → timestamp (ISO with +08:00).
    expect(mapped!.trajectory.timestamp).toBe(Date.parse("2026-10-18T17:03:00+08:00"));
  });

  it("metadata-only states without stages produce no trajectory", () => {
    expect(
      devclawStateToTrajectory({ pipelineId: "meta", version: "1.0.0" }),
    ).toBeNull();
    expect(devclawTrajectoryGap({ pipelineId: "meta" }).missing).toEqual([
      "stdout",
      "files",
      "errors",
      "config",
    ]);
  });
});

describe("devclaw — import batch", () => {
  it("dedupes tags, orders deterministically and copies gate docs", () => {
    const items = [
      { tag: "v10.5.0", pipelineState: devclawState() as never },
      { tag: "v10.4.0", pipelineState: devclawState({ pipelineId: "v10.4.0" }) as never },
      { tag: "v10.5.0", pipelineState: devclawState({ pipelineId: "duplicate" }) as never },
    ];
    const batch = buildDevclawImportBatch(items, { tagSequence: ["v10.4.0", "v10.5.0"] });
    expect(batch.map((entry) => entry.tag)).toEqual(["v10.4.0", "v10.5.0"]);
    expect(batch[1].pipelineState.pipelineId).toBe("devclaw-v10.5.0");

    const withDocs = buildDevclawImportBatch([
      {
        tag: "v1.0.0",
        pipelineState: devclawState({ pipelineId: "v1" }) as never,
        gateDocs: [{ name: "build-gate-v1.0.0.md", ref: ".devclaw/build-gate-v1.0.0.md" }],
      },
    ]);
    expect(withDocs[0].gateDocs).toEqual([
      { name: "build-gate-v1.0.0.md", ref: ".devclaw/build-gate-v1.0.0.md" },
    ]);
  });

  it("is idempotent for repeated input (same batch, same order, deep-equal)", () => {
    const items = [
      { tag: "v2.0.0", pipelineState: devclawState({ pipelineId: "v2" }) as never },
      { tag: "v1.0.0", pipelineState: devclawState({ pipelineId: "v1" }) as never },
    ];
    expect(buildDevclawImportBatch(items)).toEqual(buildDevclawImportBatch(items));
  });

  it("rejects unsafe tags", () => {
    expect(() =>
      buildDevclawImportBatch([{ tag: "v1:bad", pipelineState: devclawState() as never }]),
    ).toThrow(/invalid devclaw import tag/);
  });
});

describe("devclaw — drift gates do not misfire on stable stage data", () => {
  it("stable derived stage stdout emits no trajectory signals", () => {
    const mapped = devclawStateToTrajectory(devclawState());
    expect(mapped).not.toBeNull();
    const signals = monitorTrajectory({
      runId: mapped!.trajectory.id,
      stdout: mapped!.trajectory.stdout,
      observedAt: 1,
    });
    expect(signals).toEqual([]);
  });

  it("stable task outcomes emit no behavior drift", () => {
    const outcomes = Array.from({ length: 6 }, (_, i) => ({
      taskId: `t${i}`,
      regime: "devclaw/pipeline",
      success: true,
      pattern: "stage-complete",
      at: i,
    }));
    expect(detectBehaviorDrift(outcomes)).toEqual([]);
  });
});
