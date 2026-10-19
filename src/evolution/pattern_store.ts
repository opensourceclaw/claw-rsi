/**
 * claw-rsi S2 — pattern card persistence (atomic JSON store).
 *
 * One file at `.devclaw/rsi-patterns.json` is the cross-process home of the
 * experience card library. Writes go to a same-directory temp file and are
 * renamed into place, so an interrupted write never leaves a half file.
 *
 * Read paths are tolerant: an absent/malformed store is an empty library, never
 * a throw and never fabricated data.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import type { MinedPattern } from "./types.js";

export const PATTERNS_RELPATH = path.join(".devclaw", "rsi-patterns.json");

export function patternStorePath(workspace: string = process.cwd()): string {
  return path.join(workspace, PATTERNS_RELPATH);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Minimal structural guard for a persisted card; unknown extra fields are kept. */
function isStoredPattern(value: unknown): value is MinedPattern {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.type === "string" &&
    typeof value.content === "string" &&
    typeof value.source === "string" &&
    typeof value.frequency === "number" &&
    Number.isFinite(value.frequency) &&
    typeof value.confidence === "number" &&
    Number.isFinite(value.confidence) &&
    typeof value.firstSeen === "number" &&
    typeof value.lastSeen === "number"
  );
}

/** Absent/unreadable/malformed store ⇒ [] (no throw, no fabrication). */
export function loadStoredPatterns(storagePath: string): MinedPattern[] {
  try {
    if (!fs.existsSync(storagePath)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(storagePath, "utf-8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStoredPattern);
  } catch {
    return [];
  }
}

/**
 * Atomic write: temp file in the same directory, then rename. A serialization
 * failure (e.g. a circular value) leaves the previous file untouched.
 */
export function savePatternsAtomic(
  storagePath: string,
  patterns: readonly MinedPattern[],
): void {
  const dir = path.dirname(storagePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(
    dir,
    `.${path.basename(storagePath)}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(patterns, null, 2)}\n`, "utf-8");
    fs.renameSync(tmp, storagePath);
  } catch (err) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {
      // best-effort cleanup; the original file was never touched
    }
    throw err;
  }
}
