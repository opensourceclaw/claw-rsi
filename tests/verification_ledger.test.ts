// claw-rsi v0.11 — verification ledger: deterministic projection + pure gate.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import {
  DEFAULT_VERIFICATION_POLICY,
  VerificationLedger,
  evaluateVerificationRecord,
  loadVerificationEvents,
  makeVerificationEvent,
  projectVerification,
} from "../src/index";
import type { VerificationEvent, VerificationEventInput } from "../src/index";

const KEY = "action:test-signature";
const DAY = 24 * 60 * 60 * 1000;

function ev(over: Partial<VerificationEventInput> & { scenarioKey?: string } = {}): VerificationEvent {
  return makeVerificationEvent({
    scenarioKey: KEY,
    runId: "r1",
    pipelineId: "p1",
    actor: "a1",
    outcome: "success",
    adviceApplied: true,
    observedAt: 1_000,
    now: 1_000,
    ...over,
  });
}

function project(events: VerificationEvent[], layer: "action" | "trajectory" = "action") {
  const record = projectVerification(events, KEY, { policy: DEFAULT_VERIFICATION_POLICY });
  return { record, decision: evaluateVerificationRecord(record, DEFAULT_VERIFICATION_POLICY, { layer, now: 10_000 }) };
}

let tmpDir: string;
beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-verify-ledger-"));
});
afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("projection — anti-gaming + determinism", () => {
  it("same run counts once; the last event wins", () => {
    const events = [
      ev({ runId: "r1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r1", outcome: "failure", observedAt: 2_000 }),
    ];
    const { record } = project(events);
    expect(record.countedRuns).toBe(1);
    expect(record.successCount).toBe(0);
    expect(record.failureCount).toBe(1);
  });

  it("adviceApplied=false is unknown: no counts, no strike, no streak", () => {
    const events = [
      ev({ runId: "r1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r2", outcome: "failure", adviceApplied: false, observedAt: 2_000 }),
      ev({ runId: "r3", outcome: "failure", adviceApplied: false, observedAt: 3_000 }),
    ];
    const { record } = project(events);
    expect(record.countedRuns).toBe(1);
    expect(record.failureCount).toBe(0);
    expect(record.failureStreak).toBe(0);
    expect(record.successRate).toBe(1);
    expect(record.lastEventAt).toBe(3_000);
  });

  it("an unknown last event supersedes an earlier counted event for the same run", () => {
    const events = [
      ev({ runId: "r1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r1", outcome: "unknown", adviceApplied: false, observedAt: 2_000 }),
    ];
    const { record } = project(events);
    expect(record.countedRuns).toBe(0);
    expect(record.successCount).toBe(0);
  });

  it("out-of-order replay is field-identical", () => {
    const events = [
      ev({ runId: "r1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r2", outcome: "failure", observedAt: 2_000 }),
      ev({ runId: "r3", outcome: "success", observedAt: 3_000 }),
      ev({ kind: "promotion", runId: null, observedAt: 4_000 }),
    ];
    const forward = projectVerification(events, KEY, { policy: DEFAULT_VERIFICATION_POLICY });
    const reverse = projectVerification([...events].reverse(), KEY, { policy: DEFAULT_VERIFICATION_POLICY });
    expect(reverse).toEqual(forward);
    const shuffled = [events[2], events[0], events[3], events[1]];
    expect(projectVerification(shuffled, KEY, { policy: DEFAULT_VERIFICATION_POLICY })).toEqual(forward);
  });
});

describe("promotion gate — P1–P6", () => {
  it("3 runs / 2 successes / diverse sources promotes", () => {
    const events = [
      ev({ runId: "r1", pipelineId: "p1", actor: "a1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r2", pipelineId: "p2", actor: "a2", outcome: "success", observedAt: 2_000 }),
      ev({ runId: "r3", pipelineId: "p2", actor: "a2", outcome: "failure", observedAt: 3_000 }),
    ];
    const { record, decision } = project(events);
    expect(record.successRate).toBe(0.666667);
    expect(decision.action).toBe("promote");
  });

  it("3 runs / 1 success fails P3; a single-source set fails P4", () => {
    const lowRate = project([
      ev({ runId: "r1", pipelineId: "p1", actor: "a1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r2", pipelineId: "p2", actor: "a2", outcome: "failure", observedAt: 2_000 }),
      ev({ runId: "r3", pipelineId: "p2", actor: "a2", outcome: "failure", observedAt: 3_000 }),
    ]);
    expect(lowRate.decision.action).toBe("none");
    expect(lowRate.decision.reasons.join(" ")).toContain("P3");

    const singleSource = project([
      ev({ runId: "r1", pipelineId: "p1", actor: "a1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r2", pipelineId: "p1", actor: "a1", outcome: "success", observedAt: 2_000 }),
      ev({ runId: "r3", pipelineId: "p1", actor: "a1", outcome: "failure", observedAt: 3_000 }),
    ]);
    expect(singleSource.decision.action).toBe("none");
    expect(singleSource.decision.reasons.join(" ")).toContain("P4");
  });

  it("heuristic layers require human confirmation (P5)", () => {
    const events = [
      ev({ runId: "r1", pipelineId: "p1", actor: "a1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r2", pipelineId: "p2", actor: "a2", outcome: "success", observedAt: 2_000 }),
      ev({ runId: "r3", pipelineId: "p2", actor: "a2", outcome: "failure", observedAt: 3_000 }),
    ];
    const { decision } = project(events, "trajectory");
    expect(decision.action).toBe("none");
    expect(decision.reasons.join(" ")).toContain("P5");
  });
});

describe("demotion + decay + re-promotion", () => {
  function verifiedEvents(): VerificationEvent[] {
    return [
      ev({ runId: "r1", pipelineId: "p1", actor: "a1", outcome: "success", observedAt: 1_000 }),
      ev({ runId: "r2", pipelineId: "p2", actor: "a2", outcome: "success", observedAt: 2_000 }),
      ev({ runId: "r3", pipelineId: "p2", actor: "a2", outcome: "failure", observedAt: 3_000 }),
      ev({ kind: "promotion", runId: null, observedAt: 4_000 }),
    ];
  }

  it("two consecutive failures demote (D1)", () => {
    const events = [
      ...verifiedEvents(),
      ev({ runId: "r4", outcome: "failure", observedAt: 5_000 }),
      ev({ runId: "r5", outcome: "failure", observedAt: 6_000 }),
    ];
    const { record, decision } = project(events, "action");
    expect(record.status).toBe("verified");
    expect(decision.action).toBe("demote");
    expect(decision.reasons.join(" ")).toContain("D1");
  });

  it("a sub-60% window demotes even without a streak (D2)", () => {
    const events = [
      ...verifiedEvents(),
      ev({ runId: "r4", outcome: "failure", observedAt: 5_000 }),
      ev({ runId: "r5", outcome: "success", observedAt: 6_000 }),
      ev({ runId: "r6", outcome: "failure", observedAt: 7_000 }),
    ];
    const { record, decision } = project(events, "action");
    expect(record.failureStreak).toBe(1);
    expect(decision.action).toBe("demote");
    expect(decision.reasons.join(" ")).toContain("D2");
  });

  it("90 days without a positive revalidation decays", () => {
    const events = verifiedEvents();
    const record = projectVerification(events, KEY, { policy: DEFAULT_VERIFICATION_POLICY });
    const decision = evaluateVerificationRecord(record, DEFAULT_VERIFICATION_POLICY, {
      layer: "action",
      now: 4_000 + 90 * DAY + 1,
    });
    expect(decision.action).toBe("decay");
  });

  it("re-promotion needs 2 new successes from 2 new runs after demotion (P6)", () => {
    const events = [
      ...verifiedEvents(),
      ev({ kind: "demotion", runId: null, observedAt: 5_000 }),
      ev({ runId: "r4", pipelineId: "p3", actor: "a3", outcome: "success", observedAt: 6_000 }),
    ];
    const oneNew = project(events, "action");
    expect(oneNew.record.status).toBe("unverified");
    expect(oneNew.decision.action).toBe("none");
    expect(oneNew.decision.reasons.join(" ")).toContain("P6");

    const twoNew = project(
      [...events, ev({ runId: "r5", pipelineId: "p3", actor: "a3", outcome: "success", observedAt: 7_000 })],
      "action",
    );
    expect(twoNew.decision.action).toBe("promote");
  });
});

describe("ledger IO — idempotency + tolerance", () => {
  it("appends once and skips corrupt lines on read", () => {
    const file = path.join(tmpDir, "events.jsonl");
    const ledger = new VerificationLedger(file);
    const input: VerificationEventInput = {
      scenarioKey: KEY,
      runId: "r1",
      pipelineId: "p1",
      actor: "a1",
      outcome: "success",
      adviceApplied: true,
      observedAt: 1_000,
      now: 1_000,
    };
    expect(ledger.append(input).duplicate).toBe(false);
    expect(ledger.append(input).duplicate).toBe(true);
    fs.appendFileSync(file, "{not json\n", "utf-8");
    expect(loadVerificationEvents(file)).toHaveLength(1);
    expect(fs.readFileSync(file, "utf-8").trim().split("\n")).toHaveLength(2);
  });
});
