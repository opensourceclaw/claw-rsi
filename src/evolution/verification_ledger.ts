// claw-rsi v0.11 — verification-event ledger (design v011 §3/§4).
//
// The append-only ledger is the ONLY fact source for card verification. Card
// `verificationRecord` fields are a deterministic projection of these events;
// replaying the same events in any order yields identical records.
//
// Red lines: one counted event per (scenarioKey, runId) — last event wins;
// `adviceApplied=false` events are unknown and never enter counts or the
// failure streak (a streak can demote a card, so unproven failures must not).

import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

import type {
  FailureLayer,
  VerificationLifecycleKind,
  VerificationPolicy,
  VerificationRecord,
} from "./types.js";

export const VERIFICATION_EVENTS_RELPATH = path.join(
  ".devclaw",
  "rsi-verification-events.jsonl",
);
export const VERIFICATION_SCHEMA_VERSION = 1;
export const VERIFICATION_POLICY_VERSION = 1;

export const DEFAULT_VERIFICATION_POLICY: VerificationPolicy = {
  policyVersion: VERIFICATION_POLICY_VERSION,
  minDistinctRuns: 3,
  minSuccesses: 2,
  minSuccessRate: 0.6,
  minSources: 2,
  demotionWindow: 5,
  demotionConsecutiveFailures: 2,
  decayAfterMs: 90 * 24 * 60 * 60 * 1000,
  heuristicHumanConfirmation: true,
  repromotionMinNewSuccesses: 2,
};

export type VerificationEventKind = "reverified" | VerificationLifecycleKind;
export type VerificationOutcome = "success" | "failure" | "unknown";
export type VerificationAdviceSource =
  | "runtime-annotation"
  | "human-attestation"
  | "measure-replay"
  | null;

export interface VerificationEvent {
  schemaVersion: 1;
  eventId: string;
  kind: VerificationEventKind;
  scenarioKey: string;
  cardId: string | null;
  cardLayer: FailureLayer | null;

  runId: string | null;
  pipelineId: string | null;
  project: string | null;
  actor: string | null;

  outcome: VerificationOutcome;
  adviceApplied: boolean;
  adviceSource: VerificationAdviceSource;
  evidenceRef: string | null;

  observedAt: number;
  capturedAt: number;
  dedupeKey: string;
  policyVersion: number;
  gateSnapshot?: {
    distinctRuns: number;
    successCount: number;
    failureCount: number;
    successRate: number | null;
    distinctPipelines: number;
    distinctActors: number;
    failureStreak: number;
    reason: string;
  };
  reason: string;
}

export interface VerificationEventInput {
  kind?: VerificationEventKind;
  scenarioKey: string;
  cardId?: string | null;
  cardLayer?: FailureLayer | null;
  runId?: string | null;
  pipelineId?: string | null;
  project?: string | null;
  actor?: string | null;
  outcome?: VerificationOutcome;
  adviceApplied?: boolean;
  adviceSource?: VerificationAdviceSource;
  evidenceRef?: string | null;
  observedAt?: number;
  /** Event capture time (defaults to observedAt). */
  now?: number;
  policyVersion?: number;
  gateSnapshot?: VerificationEvent["gateSnapshot"];
  reason?: string;
}

export interface VerificationProjectionOptions {
  policy?: VerificationPolicy;
  now?: number;
}

export type VerificationAction = "promote" | "demote" | "decay" | "none";

export interface VerificationDecision {
  action: VerificationAction;
  reasons: string[];
  record: VerificationRecord;
}

const LIFECYCLE_KINDS: readonly VerificationLifecycleKind[] = [
  "promotion",
  "demotion",
  "decay",
  "human-confirmation",
];

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function isLifecycle(kind: VerificationEventKind): kind is VerificationLifecycleKind {
  return (LIFECYCLE_KINDS as readonly string[]).includes(kind);
}

function isEvent(value: unknown): value is VerificationEvent {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const event = value as Record<string, unknown>;
  if (event.schemaVersion !== VERIFICATION_SCHEMA_VERSION) return false;
  if (typeof event.eventId !== "string" || event.eventId.length === 0) return false;
  if (typeof event.scenarioKey !== "string" || event.scenarioKey.length === 0) return false;
  if (typeof event.kind !== "string") return false;
  if (!["reverified", ...LIFECYCLE_KINDS].includes(event.kind)) return false;
  if (!["success", "failure", "unknown"].includes(event.outcome as string)) return false;
  if (typeof event.adviceApplied !== "boolean") return false;
  if (typeof event.observedAt !== "number" || !Number.isFinite(event.observedAt)) return false;
  if (typeof event.capturedAt !== "number" || !Number.isFinite(event.capturedAt)) return false;
  if (typeof event.policyVersion !== "number" || !Number.isFinite(event.policyVersion)) return false;
  return true;
}

function orderOf(a: VerificationEvent, b: VerificationEvent): number {
  return a.observedAt - b.observedAt || a.eventId.localeCompare(b.eventId);
}

function countedOf(event: VerificationEvent): boolean {
  return (
    event.kind === "reverified" &&
    event.adviceApplied === true &&
    (event.outcome === "success" || event.outcome === "failure") &&
    typeof event.runId === "string" &&
    event.runId.length > 0
  );
}

function eventIdOf(input: {
  scenarioKey: string;
  runId?: string | null;
  kind: string;
  outcome: string;
  evidenceRef?: string | null;
  observedAt: number;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        input.scenarioKey,
        input.runId ?? "",
        input.kind,
        input.outcome,
        input.evidenceRef ?? "",
        input.observedAt,
      ]),
    )
    .digest("hex")
    .slice(0, 32);
}

/** Deterministic event construction; the same inputs produce the same id. */
export function makeVerificationEvent(input: VerificationEventInput): VerificationEvent {
  const kind = input.kind ?? "reverified";
  const observedAt = input.observedAt ?? input.now ?? Date.now();
  const capturedAt = input.now ?? observedAt;
  const outcome =
    input.outcome ??
    (kind === "promotion" || kind === "human-confirmation"
      ? "success"
      : kind === "demotion"
        ? "failure"
        : "unknown");
  const eventId = eventIdOf({
    scenarioKey: input.scenarioKey,
    runId: input.runId ?? null,
    kind,
    outcome,
    evidenceRef: input.evidenceRef ?? null,
    observedAt,
  });
  return {
    schemaVersion: 1,
    eventId,
    kind,
    scenarioKey: input.scenarioKey,
    cardId: input.cardId ?? null,
    cardLayer: input.cardLayer ?? null,
    runId: input.runId ?? null,
    pipelineId: input.pipelineId ?? null,
    project: input.project ?? null,
    actor: input.actor ?? null,
    outcome,
    adviceApplied: input.adviceApplied ?? false,
    adviceSource: input.adviceSource ?? null,
    evidenceRef: input.evidenceRef ?? null,
    observedAt,
    capturedAt,
    dedupeKey: `${input.scenarioKey}|${input.runId ?? eventId}`,
    policyVersion: input.policyVersion ?? VERIFICATION_POLICY_VERSION,
    ...(input.gateSnapshot !== undefined ? { gateSnapshot: input.gateSnapshot } : {}),
    reason: input.reason ?? "",
  };
}

/** Tolerant JSONL read; malformed lines are skipped (no fabrication). */
export function loadVerificationEvents(file: string): VerificationEvent[] {
  try {
    if (!fs.existsSync(file)) return [];
    const events: VerificationEvent[] = [];
    for (const line of fs.readFileSync(file, "utf-8").split("\n")) {
      const trimmed = line.trim();
      if (trimmed.length === 0) continue;
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (isEvent(parsed)) events.push(parsed);
      } catch {
        // skip malformed line
      }
    }
    return events;
  } catch {
    return [];
  }
}

/**
 * Deterministic projection. All ordering is (observedAt, eventId) — never
 * file order — so an out-of-order replay is field-identical.
 */
export function projectVerification(
  events: ReadonlyArray<VerificationEvent>,
  scenarioKey: string,
  opts: VerificationProjectionOptions = {},
): VerificationRecord {
  const policy = opts.policy ?? DEFAULT_VERIFICATION_POLICY;
  const ordered = events
    .filter((event) => event.scenarioKey === scenarioKey)
    .sort(orderOf);

  const lifecycle = ordered.filter(
    (event): event is VerificationEvent & { kind: VerificationLifecycleKind } =>
      isLifecycle(event.kind),
  );
  const lastLifecycle = lifecycle.length > 0 ? lifecycle[lifecycle.length - 1] : null;
  const status = lastLifecycle !== null &&
    (lastLifecycle.kind === "promotion" || lastLifecycle.kind === "human-confirmation")
    ? "verified"
    : "unverified";

  // (scenarioKey, runId) — last event wins, including unknown events; only a
  // countable last event enters the statistics.
  const byRun = new Map<string, VerificationEvent>();
  for (const event of ordered) {
    if (event.kind === "reverified" && typeof event.runId === "string" && event.runId.length > 0) {
      byRun.set(event.runId, event);
    }
  }
  const counted = [...byRun.values()].filter(countedOf).sort(orderOf);

  const successes = counted.filter((event) => event.outcome === "success");
  const failures = counted.filter((event) => event.outcome === "failure");
  const window = counted.slice(-Math.max(1, policy.demotionWindow));
  const windowSuccesses = window.filter((event) => event.outcome === "success").length;
  const windowFailures = window.length - windowSuccesses;

  let failureStreak = 0;
  for (let i = counted.length - 1; i >= 0; i--) {
    if (counted[i].outcome !== "failure") break;
    failureStreak += 1;
  }

  const latestOf = (kind: VerificationLifecycleKind): number | null => {
    let at: number | null = null;
    for (const event of lifecycle) {
      if (event.kind === kind) at = at === null ? event.observedAt : Math.max(at, event.observedAt);
    }
    return at;
  };
  const promotedAt = latestOf("promotion");
  const demotedAt = latestOf("demotion");
  const decayedAt = latestOf("decay");
  const humanConfirmedAt = latestOf("human-confirmation");
  const lastNegativeLifecycleAt =
    demotedAt === null && decayedAt === null
      ? null
      : Math.max(demotedAt ?? 0, decayedAt ?? 0);

  const afterLifecycle =
    lastNegativeLifecycleAt === null
      ? []
      : successes.filter((event) => event.observedAt > lastNegativeLifecycleAt);
  const newRuns = new Set(
    afterLifecycle
      .map((event) => event.runId)
      .filter((runId): runId is string => typeof runId === "string"),
  );

  const pipelines = new Set(
    counted.map((event) => event.pipelineId).filter((id): id is string => typeof id === "string" && id.length > 0),
  );
  const actors = new Set(
    counted.map((event) => event.actor).filter((actor): actor is string => typeof actor === "string" && actor.length > 0),
  );
  const lastPositiveAt =
    successes.length === 0
      ? null
      : successes.reduce((max, event) => Math.max(max, event.observedAt), 0);
  const lastEventAt =
    ordered.length === 0 ? null : ordered.reduce((max, event) => Math.max(max, event.observedAt), 0);

  return {
    status,
    countedRuns: counted.length,
    successCount: successes.length,
    failureCount: failures.length,
    successRate:
      counted.length === 0 ? null : round6(successes.length / counted.length),
    distinctPipelines: pipelines.size,
    distinctActors: actors.size,
    failureStreak,
    window: {
      samples: window.length,
      successCount: windowSuccesses,
      failureCount: windowFailures,
      successRate:
        window.length === 0 ? null : round6(windowSuccesses / window.length),
    },
    lastEventAt,
    lastPositiveAt,
    promotedAt,
    demotedAt,
    decayedAt,
    humanConfirmedAt,
    lastNegativeLifecycleAt,
    newSuccessesSinceLifecycle: afterLifecycle.length,
    newRunsSinceLifecycle: newRuns.size,
    lastLifecycleKind: lastLifecycle === null ? null : lastLifecycle.kind,
    policyVersion: policy.policyVersion,
  };
}

/**
 * Pure gate. Evaluates promotion (P1–P6), demotion (D1–D2) and decay.
 * `layer` is needed for P5 (skill/trajectory require human confirmation).
 */
export function evaluateVerificationRecord(
  record: VerificationRecord,
  policy: VerificationPolicy = DEFAULT_VERIFICATION_POLICY,
  opts: { layer?: FailureLayer | null; now?: number } = {},
): VerificationDecision {
  const now = opts.now ?? Date.now();
  const reasons: string[] = [];

  if (record.status === "unverified") {
    if (record.countedRuns < policy.minDistinctRuns) {
      reasons.push(`P1 countedRuns ${record.countedRuns} < ${policy.minDistinctRuns}`);
    }
    if (record.successCount < policy.minSuccesses) {
      reasons.push(`P2 successes ${record.successCount} < ${policy.minSuccesses}`);
    }
    if (record.successRate === null || record.successRate < policy.minSuccessRate) {
      reasons.push(`P3 rate ${record.successRate ?? "null"} < ${policy.minSuccessRate}`);
    }
    const sources = Math.max(record.distinctPipelines, record.distinctActors);
    if (sources < policy.minSources) {
      reasons.push(`P4 sources ${sources} < ${policy.minSources}`);
    }
    const heuristic =
      policy.heuristicHumanConfirmation &&
      (opts.layer === "skill" || opts.layer === "trajectory");
    if (heuristic && record.humanConfirmedAt === null) {
      reasons.push("P5 heuristic layer requires human confirmation");
    }
    if (record.lastNegativeLifecycleAt !== null) {
      if (
        record.newSuccessesSinceLifecycle < policy.repromotionMinNewSuccesses ||
        record.newRunsSinceLifecycle < policy.repromotionMinNewSuccesses
      ) {
        reasons.push(
          `P6 re-promotion needs ${policy.repromotionMinNewSuccesses} new successes/runs after lifecycle ` +
            `(have ${record.newSuccessesSinceLifecycle}/${record.newRunsSinceLifecycle})`,
        );
      }
    }
    return {
      action: reasons.length === 0 ? "promote" : "none",
      reasons: reasons.length === 0 ? ["P1-P6 satisfied"] : reasons,
      record,
    };
  }

  if (record.failureStreak >= policy.demotionConsecutiveFailures) {
    return {
      action: "demote",
      reasons: [`D1 failureStreak ${record.failureStreak} >= ${policy.demotionConsecutiveFailures}`],
      record,
    };
  }
  const windowMin = Math.min(3, policy.demotionWindow);
  if (
    record.window.samples >= windowMin &&
    record.window.successRate !== null &&
    record.window.successRate < policy.minSuccessRate
  ) {
    return {
      action: "demote",
      reasons: [
        `D2 window rate ${record.window.successRate} < ${policy.minSuccessRate} ` +
          `(${record.window.samples} samples)`,
      ],
      record,
    };
  }

  // Both a positive revalidation and a human confirmation refresh freshness;
  // use the latest recorded one (a manual confirmation must not decay at once).
  const anchorCandidates = [record.lastPositiveAt, record.humanConfirmedAt].filter(
    (value): value is number => value !== null,
  );
  const anchor = anchorCandidates.length === 0 ? null : Math.max(...anchorCandidates);
  if (anchor !== null && now - anchor >= policy.decayAfterMs) {
    return {
      action: "decay",
      reasons: [`decay: no positive revalidation for ${now - anchor}ms >= ${policy.decayAfterMs}ms`],
      record,
    };
  }

  return { action: "none", reasons: ["no lifecycle change"], record };
}

/** In-process + optional file-backed ledger. */
export class VerificationLedger {
  private cache: VerificationEvent[] | null = null;

  constructor(private readonly file: string | null) {}

  read(): VerificationEvent[] {
    if (this.cache === null) this.cache = this.file === null ? [] : loadVerificationEvents(this.file);
    return [...this.cache];
  }

  append(input: VerificationEventInput): {
    ok: boolean;
    duplicate: boolean;
    event: VerificationEvent;
    error?: string;
  } {
    const event = makeVerificationEvent(input);
    const events = this.read();
    if (events.some((existing) => existing.eventId === event.eventId)) {
      return { ok: true, duplicate: true, event };
    }
    this.cache = [...events, event];
    if (this.file === null) return { ok: true, duplicate: false, event };
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.appendFileSync(this.file, `${JSON.stringify(event)}\n`, "utf-8");
      return { ok: true, duplicate: false, event };
    } catch (err) {
      return {
        ok: false,
        duplicate: false,
        event,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  project(scenarioKey: string, opts: VerificationProjectionOptions = {}): VerificationRecord {
    return projectVerification(this.read(), scenarioKey, opts);
  }

  evaluate(
    scenarioKey: string,
    opts: { policy?: VerificationPolicy; layer?: FailureLayer | null; now?: number } = {},
  ): VerificationDecision {
    const record = this.project(scenarioKey, { policy: opts.policy, now: opts.now });
    return evaluateVerificationRecord(record, opts.policy ?? DEFAULT_VERIFICATION_POLICY, {
      layer: opts.layer,
      now: opts.now,
    });
  }
}
