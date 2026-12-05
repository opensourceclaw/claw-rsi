/**
 * claw-rsi — tool-result envelope regression (2026-12-05)
 *
 * Both plugin faces used to return an empty structured `details: {}` while the
 * MCP `content` text carried the full payload. Dataplane sweeps read the
 * structured face first, so a truthy `{}` surfaced as "answered, no payload".
 * The envelope must carry the payload in `details`, matching OpenClaw's native
 * jsonResult (`{ content, details: payload }`).
 */
import { describe, it, expect } from "vitest";
import rsiPlugin from "../claw_rsi_plugin/src/index";
import { rsiTools } from "../pi_plugin/index";

interface ToolResponse {
  content: Array<{ type: string; text: string }>;
  details: unknown;
}

interface RegisteredTool {
  name: string;
  execute: (callId: string, params: Record<string, unknown>) => Promise<ToolResponse>;
}

function capturePluginTools(): Record<string, RegisteredTool> {
  const tools: Record<string, RegisteredTool> = {};
  const api = {
    pluginConfig: {},
    registerTool(tool: RegisteredTool) {
      tools[tool.name] = tool;
    },
  };
  // definePluginEntry() returns { register(api) }
  (rsiPlugin as unknown as { register(api: typeof api): void }).register(api);
  return tools;
}

function expectNonEmptyDetails(details: unknown): Record<string, unknown> {
  expect(details).toBeTypeOf("object");
  expect(details).not.toBeNull();
  const record = details as Record<string, unknown>;
  expect(Object.keys(record).length).toBeGreaterThan(0);
  return record;
}

describe("OpenClaw plugin tool-result envelope", () => {
  it("rsi_status carries its payload in details (non-empty, scores present)", async () => {
    const tool = capturePluginTools().rsi_status;
    expect(tool).toBeDefined();

    const result = await tool.execute("envelope-openclaw-rsi_status", {});
    const details = expectNonEmptyDetails(result.details);
    const snapshot = details.snapshot as Record<string, unknown> | undefined;
    expect(snapshot).toBeDefined();
    for (const key of ["healthScore", "coverageScore", "performanceScore"]) {
      expect(typeof snapshot?.[key]).toBe("number");
    }

    // content remains complete and mirrors the structured payload
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as {
      snapshot?: Record<string, unknown>;
    };
    expect(parsed.snapshot?.healthScore).toBe(snapshot?.healthScore);
  });
});

describe("pi plugin tool-result envelope", () => {
  it("rsi_status carries its payload in details (non-empty, scores present)", async () => {
    const tool = rsiTools.find((t) => t.name === "rsi_status");
    expect(tool).toBeDefined();

    const result = (await tool!.execute(
      "envelope-pi-rsi_status",
      {},
    )) as unknown as ToolResponse;
    const details = expectNonEmptyDetails(result.details);
    for (const key of ["healthScore", "coverageScore", "performanceScore"]) {
      expect(typeof details[key]).toBe("number");
    }

    // content remains complete and mirrors the structured payload
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as Record<string, unknown>;
    expect(parsed.healthScore).toBe(details.healthScore);
  });
});
