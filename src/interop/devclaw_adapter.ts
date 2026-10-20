/**
 * claw-rsi — devclaw-pipeline bridge (implementation task 2026-10-20).
 *
 * Two directions, one mapping table:
 *   A. claw-rsi run ledger → devclaw pipeline-state (for claw-graph import)
 *   B. devclaw pipeline-state → ExecutionTrajectory (for the S2 card loop)
 *
 * FIELD MAPPING (authoritative table: DEVCLAW_FIELD_MAP below)
 * ┌─────────────────────────────┬───────────────────────────────────────────┐
 * │ claw-rsi run ledger         │ devclaw pipeline-state                     │
 * ├─────────────────────────────┼───────────────────────────────────────────┤
 * │ runId                       │ pipelineId = `rsi-<runId>`                 │
 * │ outcome measured/failed     │ stages.CYCLE.status completed/failed       │
 * │ proposalId + provenance     │ notes + _adapter (audit only)              │
 * │ (no stage history)          │ currentStage=CYCLE, currentSubStage=outcome│
 * └─────────────────────────────┴───────────────────────────────────────────┘
 * ┌─────────────────────────────┬───────────────────────────────────────────┐
 * │ devclaw pipeline-state      │ ExecutionTrajectory                        │
 * ├─────────────────────────────┼───────────────────────────────────────────┤
 * │ stages / currentStage       │ stdout (derived: one line per stage)       │
 * │ config                      │ config (copied; pipelineId/version merged) │
 * │ errors / files (if present) │ errors / files (verbatim)                  │
 * │ startedAt / updatedAt       │ timestamp (parsed; 0 when no source)       │
 * │ (absent errors/files)       │ [] / {} — explicit empty, documented gap   │
 * └─────────────────────────────┴───────────────────────────────────────────┘
 *
 * Strict mode requires all four trajectory fields on the raw state (the S2
 * adapter contract) and therefore selects none of today's devclaw snapshots.
 * Derived mode maps real stage/config data and leaves errors/files explicitly
 * empty when they have no source — it never invents error or file content.
 */

import type { MeasureRunEntry } from "../sandbox/run-ledger.js";
import type { ExecutionTrajectory, OriginRunRef } from "../evolution/types.js";

export interface DevclawPipelineState {
  pipelineId: string;
  version?: string;
  pipelineType?: string;
  currentStage?: string;
  currentSubStage?: string;
  stages?: Record<string, { status?: string }>;
  repoIdentity?: string[];
  notes?: string;
  startedAt?: string;
  updatedAt?: number;
  [key: string]: unknown;
}

export interface DevclawGateDoc {
  name: string;
  ref: string;
}

export interface DevclawImportEntry {
  tag: string;
  pipelineState: DevclawPipelineState;
  gateDocs?: DevclawGateDoc[];
}

export interface DevclawBatchItem {
  tag: string;
  pipelineState: DevclawPipelineState;
  gateDocs?: DevclawGateDoc[];
}

export interface DevclawFieldGap {
  missing: string[];
  present: Record<string, boolean>;
}

export type DevclawMappingMode = "strict" | "derived";

export interface MappedDevclawTrajectory {
  trajectory: ExecutionTrajectory;
  origin: OriginRunRef;
  mode: DevclawMappingMode;
  gap: DevclawFieldGap;
}

/** Authoritative field-mapping table (also asserted by the unit tests). */
export const DEVCLAW_FIELD_MAP: ReadonlyArray<{
  from: string;
  to: string;
  note: string;
}> = [
  {
    from: "claw-rsi runId",
    to: "devclaw pipelineId (`rsi-<runId>`)",
    note: "namespace-safe; the graph tag is supplied separately",
  },
  {
    from: "claw-rsi outcome",
    to: "devclaw stages.CYCLE.status",
    note: "measured → completed, failed → failed",
  },
  {
    from: "claw-rsi proposalId/provenance",
    to: "devclaw notes + _adapter",
    note: "audit only; never a graph event",
  },
  {
    from: "devclaw stages/currentStage",
    to: "ExecutionTrajectory.stdout (derived)",
    note: "one line per recorded stage; only recorded stages, no history invented",
  },
  {
    from: "devclaw config fields",
    to: "ExecutionTrajectory.config",
    note: "copied; pipelineId/version merged in for provenance",
  },
  {
    from: "devclaw errors/files",
    to: "ExecutionTrajectory.errors/files",
    note: "used only when present on the raw state; explicit empty otherwise",
  },
  {
    from: "devclaw startedAt/updatedAt",
    to: "ExecutionTrajectory.timestamp",
    note: "parsed; 0 when the source carries no timestamp",
  },
];

const TAG_RE = /^[A-Za-z0-9._-]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function isStringMap(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === "string");
}

function isErrorArray(value: unknown): value is Array<{ error: string; context: string }> {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        isRecord(entry) &&
        typeof entry.error === "string" &&
        typeof entry.context === "string",
    )
  );
}

function timestampOf(state: DevclawPipelineState): number {
  if (typeof state.updatedAt === "number" && Number.isFinite(state.updatedAt)) {
    return state.updatedAt;
  }
  if (typeof state.startedAt === "string") {
    const parsed = Date.parse(state.startedAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

/**
 * A. claw-rsi run ledger → devclaw pipeline-state. No trajectory fields are
 * copied: the graph importer needs stages, not execution logs.
 */
export function runLedgerToPipelineState(
  entry: MeasureRunEntry,
  opts: { version?: string } = {},
): DevclawPipelineState {
  return {
    pipelineId: `rsi-${entry.runId}`,
    ...(opts.version !== undefined ? { version: opts.version } : {}),
    pipelineType: "measure",
    currentStage: "CYCLE",
    currentSubStage: entry.outcome,
    stages: { CYCLE: { status: entry.outcome === "measured" ? "completed" : "failed" } },
    repoIdentity: ["claw-rsi"],
    notes: `sandbox measure ${entry.runId} proposal=${entry.proposalId} outcome=${entry.outcome}`,
    ...(entry.at.length > 0 ? { startedAt: entry.at } : {}),
    _adapter: {
      source: "claw-rsi",
      runId: entry.runId,
      proposalId: entry.proposalId,
      provenance: entry.provenance,
    },
  };
}

/** Report which raw trajectory fields exist (no inference). */
export function devclawTrajectoryGap(raw: unknown): DevclawFieldGap {
  const state = isRecord(raw) ? raw : {};
  const present = {
    pipelineId: typeof state.pipelineId === "string" && state.pipelineId.length > 0,
    stdout: isStringArray(state.stdout),
    files: isStringMap(state.files),
    errors: isErrorArray(state.errors),
    config: isRecord(state.config),
  };
  return {
    present,
    missing: ["stdout", "files", "errors", "config"].filter(
      (key) => !present[key as keyof typeof present],
    ),
  };
}

/**
 * B. devclaw pipeline-state → ExecutionTrajectory.
 *
 * strict: all four raw trajectory fields must exist (S2 adapter contract).
 * derived: map recorded stages/config; errors/files are used verbatim when
 * present and left explicitly empty otherwise. Returns null when the state has
 * no mappable content (never a fabricated empty trajectory).
 */
export function devclawStateToTrajectory(
  raw: unknown,
  opts: { mode?: DevclawMappingMode; ledgerRef?: string } = {},
): MappedDevclawTrajectory | null {
  if (!isRecord(raw)) return null;
  const pipelineId = raw.pipelineId;
  if (typeof pipelineId !== "string" || pipelineId.length === 0) return null;

  const mode = opts.mode ?? "derived";
  const gap = devclawTrajectoryGap(raw);
  const state = raw as DevclawPipelineState;

  if (mode === "strict" && gap.missing.length > 0) return null;

  const rawStdout = isStringArray(raw.stdout) ? raw.stdout : null;
  const activeStage =
    typeof raw.currentStage === "string"
      ? raw.currentStage
      : typeof raw.stage === "string"
        ? raw.stage
        : null;
  const derivedStdout: string[] = [];
  if (isRecord(raw.stages)) {
    for (const [name, value] of Object.entries(raw.stages)) {
      const status = isRecord(value) && typeof value.status === "string" ? value.status : undefined;
      derivedStdout.push(status !== undefined ? `stage ${name}: ${status}` : `stage ${name}`);
    }
  } else if (activeStage !== null) {
    const status =
      typeof raw.currentSubStage === "string"
        ? raw.currentSubStage
        : typeof raw.status === "string"
          ? raw.status
          : undefined;
    derivedStdout.push(status !== undefined ? `stage ${activeStage}: ${status}` : `stage ${activeStage}`);
  }
  if (Array.isArray(raw.stageHistory)) {
    for (const entry of raw.stageHistory) {
      if (!isRecord(entry)) continue;
      const from = typeof entry.from === "string" ? entry.from : "";
      const to = typeof entry.to === "string" ? entry.to : "";
      if (to.length === 0) continue;
      derivedStdout.push(from.length > 0 ? `stage ${from} -> ${to}` : `stage start -> ${to}`);
    }
  }
  if (Array.isArray(raw.subStageHistory)) {
    for (const entry of raw.subStageHistory) {
      if (!isRecord(entry)) continue;
      const from = typeof entry.from === "string" ? entry.from : "";
      const to = typeof entry.to === "string" ? entry.to : "";
      if (to.length === 0) continue;
      derivedStdout.push(from.length > 0 ? `substage ${from} -> ${to}` : `substage start -> ${to}`);
    }
  }
  if (isRecord(raw.subStages)) {
    for (const [stage, value] of Object.entries(raw.subStages)) {
      if (!isRecord(value)) continue;
      for (const [name, sub] of Object.entries(value)) {
        const status = isRecord(sub) && typeof sub.status === "string" ? sub.status : undefined;
        derivedStdout.push(
          status !== undefined ? `substage ${stage}/${name}: ${status}` : `substage ${stage}/${name}`,
        );
      }
    }
  }
  const stdout = rawStdout ?? derivedStdout;

  const errors = isErrorArray(raw.errors)
    ? raw.errors.map((entry) => ({ error: entry.error, context: entry.context }))
    : [];
  const files = isStringMap(raw.files) ? { ...raw.files } : {};
  const sourceConfig = isRecord(raw.config) ? raw.config : {};
  const config: Record<string, unknown> = {
    ...sourceConfig,
    pipelineId,
    ...(typeof raw.version === "string" ? { version: raw.version } : {}),
    ...(typeof raw.pipelineType === "string" ? { pipelineType: raw.pipelineType } : {}),
    ...(Array.isArray(raw.repoIdentity)
      ? { repoIdentity: raw.repoIdentity.filter((entry): entry is string => typeof entry === "string") }
      : {}),
    adapter: "devclaw-pipeline",
  };

  const hasMappableSource =
    stdout.length > 0 ||
    errors.length > 0 ||
    Object.keys(files).length > 0 ||
    Object.keys(sourceConfig).length > 0 ||
    activeStage !== null ||
    isRecord(raw.stages) ||
    (Array.isArray(raw.stageHistory) && raw.stageHistory.length > 0) ||
    (Array.isArray(raw.subStageHistory) && raw.subStageHistory.length > 0) ||
    (isRecord(raw.subStages) && Object.keys(raw.subStages).length > 0);
  if (!hasMappableSource) return null;

  const timestamp = timestampOf(state);
  const project =
    Array.isArray(raw.repoIdentity) && typeof raw.repoIdentity[0] === "string"
      ? raw.repoIdentity[0]
      : "devclaw";
  const session = typeof raw.version === "string" ? raw.version : pipelineId;

  return {
    mode,
    gap,
    trajectory: {
      id: pipelineId,
      project,
      session,
      stdout,
      files,
      errors,
      config,
      timestamp,
    },
    origin: {
      runId: pipelineId,
      ledgerRef: opts.ledgerRef ?? "devclaw:.devclaw/pipeline-state*.json",
      capturedAt: timestamp,
    },
  };
}

/**
 * Build the claw-graph `importRunLedger` batch. Tags are unique (first wins)
 * and ordered deterministically; re-running with the same items yields the same
 * entries, and the importer itself reports `unchanged` on a repeated import.
 */
export function buildDevclawImportBatch(
  items: ReadonlyArray<DevclawBatchItem>,
  opts: { tagSequence?: ReadonlyArray<string> } = {},
): DevclawImportEntry[] {
  const byTag = new Map<string, DevclawImportEntry>();
  for (const item of items) {
    if (!TAG_RE.test(item.tag)) {
      throw new RangeError(`invalid devclaw import tag: ${JSON.stringify(item.tag)}`);
    }
    if (byTag.has(item.tag)) continue; // first wins — idempotent input handling
    byTag.set(item.tag, {
      tag: item.tag,
      pipelineState: item.pipelineState,
      ...(item.gateDocs !== undefined && item.gateDocs.length > 0
        ? { gateDocs: [...item.gateDocs] }
        : {}),
    });
  }

  const order = opts.tagSequence;
  const entries = [...byTag.values()];
  if (order !== undefined) {
    const index = new Map(order.map((tag, i) => [tag, i]));
    entries.sort(
      (a, b) =>
        (index.get(a.tag) ?? Number.MAX_SAFE_INTEGER) -
          (index.get(b.tag) ?? Number.MAX_SAFE_INTEGER) || a.tag.localeCompare(b.tag),
    );
  } else {
    entries.sort((a, b) => a.tag.localeCompare(b.tag));
  }
  return entries;
}
