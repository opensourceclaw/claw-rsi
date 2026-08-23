/**
 * claw-rsi — rsi_run_cycle includeProposals 参数(透出提案明细)
 *
 * 直接执行 pi_plugin 的 rsi_run_cycle 工具(TS 源,由 vitest 转换):
 * - includeProposals:false/缺省 → 返回形状与既有完全一致(无 proposals 字段)
 * - includeProposals:true → 返回 proposals 数组,长度 == proposalCount,每项含 id/domain/riskLevel/description
 */
import { describe, it, expect } from "vitest";
import { rsiTools } from "../pi_plugin/index";

function findTool(name: string) {
  const tool = rsiTools.find((t) => t.name === name);
  if (!tool) throw new Error(`tool ${name} not found`);
  return tool;
}

function parseText(resp: { content: Array<{ type: string; text: string }> }): Record<string, unknown> {
  const text = resp.content[0]?.text ?? "{}";
  return JSON.parse(text) as Record<string, unknown>;
}

describe("rsi_run_cycle includeProposals", () => {
  const tool = findTool("rsi_run_cycle");

  it("缺省(不传 includeProposals)→ 返回不含 proposals 字段", async () => {
    const resp = await tool.execute("t-default", {});
    const result = parseText(resp);
    expect(result).not.toHaveProperty("proposals");
    expect(result).toHaveProperty("proposalCount");
  });

  it("includeProposals:false → 返回不含 proposals 字段(向后兼容)", async () => {
    const resp = await tool.execute("t-false", { includeProposals: false });
    const result = parseText(resp);
    expect(result).not.toHaveProperty("proposals");
  });

  it("includeProposals:true → proposals 数组,长度 == proposalCount,每项含 id/domain/riskLevel/description", async () => {
    const resp = await tool.execute("t-true", { includeProposals: true });
    const result = parseText(resp);
    expect(result).toHaveProperty("proposals");
    const proposals = result.proposals as Array<Record<string, unknown>>;
    expect(proposals.length).toBe(result.proposalCount);
    for (const p of proposals) {
      expect(p.id).toBeDefined();
      expect(p.domain).toBeDefined();
      expect(p.riskLevel).toBeDefined();
      expect(p.description).toBeDefined();
    }
  });

  it("includeProposals:true 与 dryRun:true 可同用", async () => {
    const resp = await tool.execute("t-both", { dryRun: true, includeProposals: true });
    const result = parseText(resp);
    expect(result).toHaveProperty("proposals");
    expect(result).toHaveProperty("success");
  });
});
