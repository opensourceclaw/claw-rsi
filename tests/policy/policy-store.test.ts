/**
 * claw-rsi v6.0.0-rc.1 — policy store tests (design §3.4/§5.3).
 * Fault tolerance (damaged entries skipped), upsert-by-id semantics,
 * zero-retro (foreign files untouched), restorePolicy entry.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createHash } from "crypto";
import { AutoRollback } from "../../src/evolution/auto_rollback.js";
import { initialPolicy, policyIdOf } from "../../src/policy/policy-registry.js";
import { loadPolicies, POLICY_STORE_RELPATH, restorePolicy, upsertPolicy } from "../../src/policy/policy-store.js";
import type { PolicyVersionRecord } from "../../src/policy/policy-types.js";

let workspace: string;

beforeEach(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-policy-"));
});

afterEach(() => {
  try {
    fs.rmSync(workspace, { recursive: true });
  } catch {
    // best-effort cleanup
  }
});

function storePath(): string {
  return path.join(workspace, POLICY_STORE_RELPATH);
}

function sha(file: string): string {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

describe("loadPolicies / upsertPolicy", () => {
  it("missing store file → empty array (no throw)", () => {
    expect(loadPolicies(workspace)).toEqual([]);
  });

  it("upsert appends once per id, replaces on re-upsert, and reloads round-trip", () => {
    const zero = initialPolicy(1000);
    upsertPolicy(workspace, zero);
    expect(loadPolicies(workspace).map((r) => r.id)).toEqual([zero.id]);

    // same id re-upsert (status migration) → single record, updated status
    upsertPolicy(workspace, { ...zero, status: "rolled-back" });
    const reloaded = loadPolicies(workspace);
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].status).toBe("rolled-back");

    // new id → appended
    const otherChoices = zero.choices.map((c) =>
      c.decisionPoint === "batch-parallelism" ? { ...c, concurrentBatches: 2 } : c,
    );
    const other: PolicyVersionRecord = { ...zero, id: policyIdOf(otherChoices), choices: otherChoices, parentId: zero.id };
    upsertPolicy(workspace, other);
    expect(loadPolicies(workspace).map((r) => r.id)).toEqual([zero.id, other.id]);
  });

  it("skips damaged entries on read (never throws, never repairs)", () => {
    const zero = initialPolicy(1000);
    fs.mkdirSync(path.dirname(storePath()), { recursive: true });
    fs.writeFileSync(
      storePath(),
      JSON.stringify([zero, { id: "π:zzz" }, null, "junk", { ...zero, id: "not-prefixed" }], null, 2),
      "utf-8",
    );
    const loaded = loadPolicies(workspace);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe(zero.id);
  });

  it("zero-retro: foreign files in the workspace are byte-identical after store operations", () => {
    const history = path.join(workspace, "rsi-history.json");
    fs.writeFileSync(history, "[]\n", "utf-8");
    const before = sha(history);
    upsertPolicy(workspace, initialPolicy(1));
    loadPolicies(workspace);
    expect(sha(history)).toBe(before);
    expect(fs.existsSync(storePath())).toBe(true); // only the policy store file is written
  });
});

describe("restorePolicy (design §5.3 recovery entry)", () => {
  it("re-adopts the target version and persists the status flip", () => {
    const zero = initialPolicy(1000);
    upsertPolicy(workspace, { ...zero, status: "rolled-back" });
    const restored = restorePolicy(workspace, zero.id);
    expect(restored.status).toBe("adopted");
    expect(loadPolicies(workspace)[0].status).toBe("adopted");
  });

  it("throws for an unknown policy id", () => {
    expect(() => restorePolicy(workspace, "π:0000000000000000")).toThrow("policy not found");
  });

  it("rollback chain: AutoRollback flags a constructed degraded strategy (threshold 0.05, reused as-is)", () => {
    const autoRollback = new AutoRollback();
    const asProposal = { id: "π:test" } as never;
    autoRollback.saveBaseline(asProposal, { v: 0.5, quality: 0.3, throughput: 1 });
    const state = autoRollback.checkRegression(asProposal, { v: 0.4, quality: 0.3, throughput: 1 });
    expect(state.regressed).toBe(true); // 0.5 → 0.4 = −20% > 5% threshold
    const gentle = autoRollback.checkRegression(asProposal, { v: 0.49, quality: 0.3, throughput: 1 });
    expect(gentle.regressed).toBe(false); // −2% within threshold
  });
});
