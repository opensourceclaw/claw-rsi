/**
 * claw-rsi S2 — run ledger → ExecutionTrajectory adapter.
 *
 * The production history store carries no execution trajectory today (spike B1),
 * so this adapter is deliberately tolerant and NON-fabricating: a ledger entry
 * is adapted ONLY when it actually contains the full trajectory fields
 * (stdout/files/errors/config). Metadata-only entries return null and therefore
 * never enter the card loop.
 */

import type { ExecutionTrajectory, OriginRunRef } from "./types.js";

export interface AdaptedRunTrajectory {
  trajectory: ExecutionTrajectory;
  /** backlog-E provenance ref for the resulting cards. */
  origin: OriginRunRef;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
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

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Adapt one run-ledger entry. Returns null unless ALL trajectory fields exist —
 * no empty arrays/defaults are invented for a missing source.
 */
export function adaptRunLedgerEntry(raw: unknown): AdaptedRunTrajectory | null {
  if (!isRecord(raw)) return null;
  const runId = raw.runId;
  const ledgerRef = raw.ledgerRef;
  const project = raw.project;
  const session = raw.session;
  if (!isNonEmptyString(runId) || !isNonEmptyString(ledgerRef)) return null;
  if (!isNonEmptyString(project) || !isNonEmptyString(session)) return null;
  if (
    !isStringArray(raw.stdout) ||
    !isStringMap(raw.files) ||
    !isErrorArray(raw.errors) ||
    !isRecord(raw.config)
  ) {
    return null;
  }

  const capturedAt = finiteOrNull(raw.capturedAt);
  const timestamp = finiteOrNull(raw.timestamp) ?? capturedAt;
  if (timestamp === null) return null;

  return {
    trajectory: {
      id: isNonEmptyString(raw.id) ? raw.id : runId,
      project,
      session,
      stdout: [...raw.stdout],
      files: { ...raw.files },
      errors: raw.errors.map((entry) => ({ error: entry.error, context: entry.context })),
      config: { ...raw.config },
      timestamp,
    },
    origin: {
      runId,
      ledgerRef,
      capturedAt: capturedAt ?? timestamp,
    },
  };
}
