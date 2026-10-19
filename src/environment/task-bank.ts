/**
 * claw-rsi S3 — time-stamped task bank v1 (the first real TaskSupplyFace).
 *
 * A task is admitted with `admittedAt`, an optional initial-measurement
 * difficulty baseline, a regime label and a reveal stamp. Missing sources stay
 * absent (cold start) — no difficulty score and no reveal stamp are invented.
 *
 * Temporal-reveal gate: when a query sets `notBefore`, only tasks whose reveal
 * stamp exists AND is `<= notBefore` are returned. A task without a reveal stamp
 * cannot satisfy the gate and is therefore excluded.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import {
  assertTaskCarriesNoPermissions,
  type RegimeLabel,
  type RevealStamp,
  type TaskEnvelope,
  type TaskQuery,
  type TaskSupplyFace,
} from "./types.js";

export const TASK_BANK_RELPATH = path.join(".devclaw", "rsi-task-bank.json");

export interface TaskBankRecord {
  taskId: string;
  input: unknown;
  admittedAt: number;
  /** Initial-measurement baseline; absent when no baseline was measured. */
  difficulty?: number;
  regime: RegimeLabel | null;
  reveal: RevealStamp | null;
  origin: { source: string; ref: string };
}

export interface TaskBankAddInput {
  taskId: string;
  input: unknown;
  regime?: RegimeLabel | null;
  reveal?: RevealStamp | null;
  difficulty?: number;
  admittedAt?: number;
  origin: { source: string; ref: string };
}

export interface TaskBankOptions {
  /** Workspace root; the store defaults to `<root>/.devclaw/rsi-task-bank.json`. */
  root?: string;
  storagePath?: string;
  now?: () => number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRegime(value: unknown): value is RegimeLabel {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.source === "declared" || value.source === "derived") &&
    (value.confidence === undefined || typeof value.confidence === "number")
  );
}

function isReveal(value: unknown): value is RevealStamp {
  return (
    isRecord(value) &&
    typeof value.at === "number" &&
    Number.isFinite(value.at) &&
    typeof value.basis === "string"
  );
}

function isRecordEntry(value: unknown): value is TaskBankRecord {
  if (!isRecord(value)) return false;
  if (typeof value.taskId !== "string" || value.taskId.length === 0) return false;
  if (typeof value.admittedAt !== "number" || !Number.isFinite(value.admittedAt)) return false;
  if (value.difficulty !== undefined && typeof value.difficulty !== "number") return false;
  if (value.regime !== null && !isRegime(value.regime)) return false;
  if (value.reveal !== null && !isReveal(value.reveal)) return false;
  if (!isRecord(value.origin)) return false;
  return typeof value.origin.source === "string" && typeof value.origin.ref === "string";
}

function loadRecords(storagePath: string): TaskBankRecord[] {
  try {
    if (!fs.existsSync(storagePath)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(storagePath, "utf-8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecordEntry);
  } catch {
    return [];
  }
}

function saveAtomic(storagePath: string, records: readonly TaskBankRecord[]): void {
  const dir = path.dirname(storagePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(
    dir,
    `.${path.basename(storagePath)}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(records, null, 2)}\n`, "utf-8");
    fs.renameSync(tmp, storagePath);
  } catch (err) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {
      // best-effort
    }
    throw err;
  }
}

export class JsonTaskBank implements TaskSupplyFace {
  private readonly storagePath: string;
  private readonly now: () => number;
  private records: TaskBankRecord[];

  constructor(opts: TaskBankOptions = {}) {
    this.storagePath = opts.storagePath ?? path.join(opts.root ?? process.cwd(), TASK_BANK_RELPATH);
    this.now = opts.now ?? Date.now;
    this.records = loadRecords(this.storagePath);
  }

  add(input: TaskBankAddInput): TaskBankRecord {
    if (this.records.some((record) => record.taskId === input.taskId)) {
      throw new RangeError(`task already admitted: ${input.taskId}`);
    }
    const admittedAt = input.admittedAt ?? this.now();
    if (!Number.isFinite(admittedAt)) {
      throw new RangeError(`admittedAt must be finite; got ${admittedAt}`);
    }
    const record: TaskBankRecord = {
      taskId: input.taskId,
      input: input.input,
      admittedAt,
      ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
      regime: input.regime ?? null,
      reveal: input.reveal ?? null,
      origin: input.origin,
    };

    // Governance guard at task-bank ingress (task supply carries no permissions).
    const envelope: TaskEnvelope = {
      taskId: record.taskId,
      input: record.input,
      regime: record.regime,
      reveal: record.reveal,
      ...(record.difficulty !== undefined ? { difficulty: record.difficulty } : {}),
      origin: record.origin,
    };
    assertTaskCarriesNoPermissions(envelope);

    this.records.push(record);
    saveAtomic(this.storagePath, this.records);
    return { ...record };
  }

  async nextTasks(query: TaskQuery): Promise<TaskEnvelope[]> {
    const limit = Math.max(0, query.limit);
    return this.records
      .filter(
        (record) =>
          query.notBefore === undefined ||
          (record.reveal !== null && record.reveal.at <= query.notBefore),
      )
      .filter((record) => query.regime === undefined || record.regime?.id === query.regime)
      .sort(
        (a, b) => a.admittedAt - b.admittedAt || a.taskId.localeCompare(b.taskId),
      )
      .slice(0, limit)
      .map((record) => ({
        taskId: record.taskId,
        input: record.input,
        regime: record.regime,
        reveal: record.reveal,
        ...(record.difficulty !== undefined ? { difficulty: record.difficulty } : {}),
        origin: record.origin,
      }));
  }

  /** Read-only snapshot for diagnostics/tests. */
  getAll(): ReadonlyArray<TaskBankRecord> {
    return this.records.map((record) => ({ ...record }));
  }
}
