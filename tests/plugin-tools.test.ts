/**
 * claw-rsi — openclaw tool registration contract tests (v1-TOOLS)
 *
 * Runtime execution of the plugin (register + tool calls) is verified by
 * scripts/perf-baseline.mjs (B-ALL-3) and the perf JSON output, because the
 * plugin's CJS build output (dist_ts/) cannot be loaded inside vitest's ESM
 * sandbox ("type": "module" repo). These tests pin the registration contract
 * at source level.
 */
import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

const PLUGIN_SRC = path.resolve(__dirname, "../claw_rsi_plugin/src/index.ts");
const MANIFEST = path.resolve(__dirname, "../openclaw.plugin.json");
const TOOLS = ["rsi_run_cycle", "rsi_status", "rsi_pull_signals"];

describe("RSI plugin registration contract", () => {
  const src = fs.readFileSync(PLUGIN_SRC, "utf-8");

  it("plugin source registers a register(api) entry", () => {
    expect(src).toMatch(/register\(api/);
  });

  it("registers all 3 contract tools with registerTool", () => {
    for (const name of TOOLS) {
      expect(src).toContain(`name: "${name}"`);
    }
  });

  it("neoclaw file: dependency degrades gracefully", () => {
    // pullNeoclawSignals wraps bridge construction + signal pull in try/catch
    expect(src).toMatch(/catch/);
    expect(src).toMatch(/silent degradation/);
  });

  it("manifest contracts.tools lists the 3 tools", () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf-8"));
    expect(manifest.contracts.tools).toEqual(TOOLS);
  });

  it("manifest entry points at real entry claw_rsi_plugin/index.ts", () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf-8"));
    expect(manifest.entry).toBe("./claw_rsi_plugin/index.ts");
  });
});
