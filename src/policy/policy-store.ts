/**
 * claw-rsi v6.0.0-rc.1 — Policy version store (design §3.4).
 *
 * `<workspace>/.devclaw/rsi-policies.json`, JSON array of PolicyVersionRecord.
 * Shape follows the repo's persistence discipline (history-store / budget):
 * damaged entries are skipped on read (never throw, never repair), the file is
 * additive-only from this version's perspective, and there is no pre-existing
 * file to retro-modify (zero-retro by construction).
 */

import * as fs from "fs";
import * as path from "path";
import { DECISION_POINT_ID_LIST, isDecisionChoice } from "../replay/types.js";
import type { PolicyVersionRecord } from "./policy-types.js";

export const POLICY_STORE_RELPATH = path.join(".devclaw", "rsi-policies.json");

const DERIVATIONS = ["initial-default", "replay-selection", "manual"] as const;
const STATUSES = ["proposed", "adopted", "rejected", "rolled-back"] as const;

function isRecordShape(v: unknown): v is PolicyVersionRecord {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.id !== "string" || !r.id.startsWith("π:")) return false;
  if (r.parentId !== null && typeof r.parentId !== "string") return false;
  if (typeof r.derivedFrom !== "string" || !(DERIVATIONS as readonly string[]).includes(r.derivedFrom)) return false;
  if (typeof r.createdAt !== "number" || !Number.isFinite(r.createdAt)) return false;
  if (typeof r.status !== "string" || !(STATUSES as readonly string[]).includes(r.status)) return false;
  if (!Array.isArray(r.choices)) return false;
  const points = new Set<string>();
  for (const choice of r.choices) {
    if (!isDecisionChoice(choice)) return false;
    points.add(choice.decisionPoint);
  }
  return DECISION_POINT_ID_LIST.every((point) => points.has(point));
}

export function loadPolicies(workspace: string): PolicyVersionRecord[] {
  const file = path.join(workspace, POLICY_STORE_RELPATH);
  let raw: string;
  try {
    raw = fs.readFileSync(file, "utf-8");
  } catch {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isRecordShape);
}

/** Upsert by id (one record per id, design §3.4) and persist the whole array. */
export function upsertPolicy(workspace: string, record: PolicyVersionRecord): string {
  const file = path.join(workspace, POLICY_STORE_RELPATH);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const existing = loadPolicies(workspace);
  const index = existing.findIndex((r) => r.id === record.id);
  if (index >= 0) existing[index] = record;
  else existing.push(record);
  fs.writeFileSync(file, `${JSON.stringify(existing, null, 2)}\n`, "utf-8");
  return file;
}

/**
 * Rollback restoration entry (design §5.3): re-adopt the target version
 * (typically the parent of a rolled-back change). Governed record action only
 * — it does NOT touch any runtime strategy (design §4 boundary).
 */
export function restorePolicy(workspace: string, policyId: string): PolicyVersionRecord {
  const existing = loadPolicies(workspace);
  const record = existing.find((r) => r.id === policyId);
  if (!record) throw new Error(`policy not found in store: ${policyId}`);
  const restored: PolicyVersionRecord = { ...record, status: "adopted" };
  upsertPolicy(workspace, restored);
  return restored;
}
