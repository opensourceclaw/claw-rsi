/**
 * S4 — probe suite end-to-end: writes an execution-log-shaped record and a
 * deterministic migration replay verdict. Network is disabled in tests.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { execFileSync } from "node:child_process";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "probe-suite-"));
}

const SCRIPT = path.resolve("scripts/probe-suite.mjs");
const CARD_REL = "tests/fixtures/actions-runner/cards/devclaw-substage-v10.2.3.json";
const CARD = path.resolve(CARD_REL);
const WORKFLOW = path.resolve(".github/workflows/probe-environment.yml");

describe("probe-suite", () => {
  it("keeps the replay card tracked and in sync with the workflow", () => {
    expect(fs.existsSync(CARD)).toBe(true);
    const workflow = fs.readFileSync(WORKFLOW, "utf-8");
    expect(workflow).toContain(CARD_REL);
  });

  it("writes a four-field execution log with measured metrics and a replay verdict", () => {
    const dir = tmp();
    const out = path.join(dir, "probe.json");
    const stdout = execFileSync(
      process.execPath,
      [SCRIPT, "--out", out, "--mode", "test", "--no-network", "--replay-card", CARD],
      { encoding: "utf-8", timeout: 60_000 },
    );
    const summary = JSON.parse(stdout) as { metrics: Record<string, number> };
    expect(summary.metrics.probeCount).toBeGreaterThan(0);

    const log = JSON.parse(fs.readFileSync(out, "utf-8")) as Record<string, unknown>;
    expect(log.schemaVersion).toBe(1);
    expect(typeof log.runId).toBe("string");
    expect(Array.isArray(log.stdout)).toBe(true);
    expect(Array.isArray(log.errors)).toBe(true);
    expect(log.files).toMatchObject({});
    expect(log.config).toMatchObject({ mode: "test" });
    const config = log.config as Record<string, unknown>;
    const metrics = config.metrics as Record<string, number>;
    expect(metrics.probeCount).toBeGreaterThan(0);
    expect(metrics.probeDurationMs).toBeGreaterThanOrEqual(0);
    expect(metrics.networkOk).toBe(0);

    const replay = config.replay as Record<string, unknown>;
    expect(replay.cardId).toBe("v10.2.3:trajectory");
    expect(["applicable", "not-applicable", "needs-rewrite"]).toContain(replay.verdict);
    expect(replay.verdict).toBe("needs-rewrite");
    expect(Array.isArray(replay.reasons)).toBe(true);
    expect((replay.reasons as unknown[]).length).toBeGreaterThan(0);

    const started = Date.parse(String(log.startedAt));
    const ended = Date.parse(String(log.endedAt));
    expect(Number.isFinite(started)).toBe(true);
    expect(ended).toBeGreaterThanOrEqual(started);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});
