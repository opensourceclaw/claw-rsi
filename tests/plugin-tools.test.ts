/**
 * claw-rsi — openclaw tool registration contract tests (v1-TOOLS)
 *
 * Runtime execution of the plugin (register + tool calls) is verified by
 * scripts/perf-baseline.mjs (B-ALL-3) and the perf JSON output, because the
 * plugin's compiled build output cannot be loaded inside vitest's ESM
 * sandbox ("type": "module" repo). These tests pin the registration contract
 * at source level.
 */
import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

const PLUGIN_SRC = path.resolve(__dirname, "../openclaw_plugin/src/index.ts");
const MANIFEST = path.resolve(__dirname, "../openclaw.plugin.json");
const PI_SRC = path.resolve(__dirname, "../pi_plugin/index.ts");
const TOOLS = ["rsi_run_cycle", "rsi_status"];

describe("RSI plugin registration contract", () => {
  const src = fs.readFileSync(PLUGIN_SRC, "utf-8");

  it("plugin source registers a register(api) entry", () => {
    expect(src).toMatch(/register\(api/);
  });

  it("registers all 2 contract tools with registerTool", () => {
    for (const name of TOOLS) {
      expect(src).toContain(`name: "${name}"`);
    }
  });

  it("ADR-205: both plugin faces are neoclaw-free (no bridge, no upward tool)", () => {
    const piSrc = fs.readFileSync(PI_SRC, "utf-8");
    for (const face of [src, piSrc]) {
      expect(face).not.toMatch(/neoclaw/i);
      expect(face).not.toMatch(/BRIDGE_MODULE/);
      expect(face).not.toContain('"rsi_pull_signals"');
    }
  });

  it("manifest contracts.tools lists the 2 tools", () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf-8"));
    expect(manifest.contracts.tools).toEqual(TOOLS);
  });

  it("manifest entry points at the built plugin entry", () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf-8"));
    // Source-install fix (2026-11-30): the nested plugin is built by the root
    // build, and runtime activation loads the built ESM entry.
    expect(manifest.entry).toBe("./openclaw_plugin/dist/index.js");
    expect(fs.existsSync(path.resolve(__dirname, "../openclaw_plugin/dist/index.js"))).toBe(true);
  });

  it("every tool execute wraps its payload in the MCP content envelope", () => {
    // 2026.11.5 drops bare execute() returns (content: undefined). The plugin
    // build cannot be imported in this ESM sandbox (see file header), so pin
    // the wrapping at source level: one toToolResult() call per contract tool.
    expect(src).toContain("function toToolResult");
    const wrapped = src.match(/return toToolResult\(\{/g) ?? [];
    expect(wrapped.length).toBe(TOOLS.length);
  });
});
