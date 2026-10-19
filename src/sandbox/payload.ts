/**
 * claw-rsi v6.6.0 — Sandbox measure-loop: candidate payload (design §4.2).
 *
 * A `CandidatePayload` is the EXTERNAL artifact that instantiates a proposal:
 * the proposal itself (proposer.ts) carries no concrete change, so the loop only
 * APPLIES a payload authored outside the loop (human / reviewed offline draft,
 * ruling R3) — it never GENERATES one.
 *
 * Fail-closed discipline (design §4.2): a missing/malformed payload, or a file
 * path that escapes the worktree root (`..` segment or absolute path), is
 * rejected — the loop skips the candidate and records a failure. Files are
 * add/overwrite ONLY (no deletion) — consistent with the E4 conservative ruling.
 */

import * as fs from "node:fs";
import * as path from "node:path";

export type SandboxTargetModule = "test" | "code" | "config" | "process";

const TARGET_MODULES: readonly SandboxTargetModule[] = ["test", "code", "config", "process"];

export interface PayloadFile {
  /** Path relative to the worktree root. */
  path: string;
  content: string;
}

export interface CandidatePayload {
  /** Links back to an existing proposal (proposer output). */
  proposalId: string;
  targetModule: SandboxTargetModule;
  /** Add/overwrite set (no deletion, E4 conservative default). */
  files: PayloadFile[];
  /** Self-declared metric dimension the payload expects to improve (drives §5.2 labelling). */
  declaredMetric?: string;
  /**
   * probe-contrast P1 (additive): the proposal's scorer value, when known. The
   * loop uses it to gate paired execution (only candidates at/above the
   * configured `minScore` are collected). Absent ⇒ ungated.
   */
  score?: number;
  /** Payload author self-disclosure (human / offline agent draft), for audit (R3). */
  authoredBy: string;
}

export interface PayloadValidation {
  ok: boolean;
  payload?: CandidatePayload;
  error?: string;
}

/** Reject absolute paths and any `..` segment — a payload must stay inside the worktree. */
export function isSafeRelativePath(p: unknown): p is string {
  if (typeof p !== "string" || p.length === 0) return false;
  if (path.isAbsolute(p)) return false;
  const norm = path.normalize(p);
  if (norm.startsWith("..") || path.isAbsolute(norm)) return false;
  return norm.split(/[\\/]/).every((seg) => seg !== "..");
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Validate a raw (parsed-JSON) payload. Fail-closed: any defect ⇒ `{ ok: false }`. */
export function validatePayload(raw: unknown): PayloadValidation {
  if (!isRecord(raw)) return { ok: false, error: "payload is not an object" };

  const proposalId = raw.proposalId;
  if (typeof proposalId !== "string" || proposalId.length === 0) {
    return { ok: false, error: "payload.proposalId must be a non-empty string" };
  }

  const targetModule = raw.targetModule;
  if (typeof targetModule !== "string" || !TARGET_MODULES.includes(targetModule as SandboxTargetModule)) {
    return { ok: false, error: `payload.targetModule must be one of ${TARGET_MODULES.join("/")}` };
  }

  const authoredBy = raw.authoredBy;
  if (typeof authoredBy !== "string" || authoredBy.length === 0) {
    return { ok: false, error: "payload.authoredBy must be a non-empty string" };
  }

  const files = raw.files;
  if (!Array.isArray(files) || files.length === 0) {
    return { ok: false, error: "payload.files must be a non-empty array" };
  }
  const resolvedFiles: PayloadFile[] = [];
  for (const entry of files) {
    if (!isRecord(entry)) return { ok: false, error: "payload.files[] entries must be objects" };
    if (!isSafeRelativePath(entry.path)) {
      return { ok: false, error: `unsafe payload file path: ${JSON.stringify(entry.path)}` };
    }
    if (typeof entry.content !== "string") {
      return { ok: false, error: `payload file ${entry.path} content must be a string` };
    }
    resolvedFiles.push({ path: path.normalize(entry.path), content: entry.content });
  }

  const declaredMetric = raw.declaredMetric;
  if (declaredMetric !== undefined && typeof declaredMetric !== "string") {
    return { ok: false, error: "payload.declaredMetric must be a string when present" };
  }

  const score = raw.score;
  if (score !== undefined && (typeof score !== "number" || !Number.isFinite(score))) {
    return { ok: false, error: "payload.score must be a finite number when present" };
  }

  return {
    ok: true,
    payload: {
      proposalId,
      targetModule: targetModule as SandboxTargetModule,
      files: resolvedFiles,
      ...(declaredMetric !== undefined ? { declaredMetric } : {}),
      ...(score !== undefined ? { score } : {}),
      authoredBy,
    },
  };
}

/** Read + parse + validate a payload JSON file. Absent/unreadable/malformed ⇒ fail-closed. */
export function loadPayload(filePath: string): PayloadValidation {
  let text: string;
  try {
    text = fs.readFileSync(filePath, "utf-8");
  } catch (err) {
    return { ok: false, error: `payload unreadable: ${err instanceof Error ? err.message : String(err)}` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return { ok: false, error: `payload not JSON: ${err instanceof Error ? err.message : String(err)}` };
  }
  return validatePayload(parsed);
}

/**
 * Load every `*.json` payload from a directory (sorted by name for determinism).
 * Defective files are surfaced as `{ ok: false }` entries (never thrown) so the
 * loop can record a failure per candidate rather than abort the whole cycle.
 */
export function loadPayloadsFromDir(dir: string): PayloadValidation[] {
  let names: string[];
  try {
    names = fs.readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }
  return names.map((n) => loadPayload(path.join(dir, n)));
}
