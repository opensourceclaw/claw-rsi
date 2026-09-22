/**
 * Vendored snapshot drift lock — claw-mem markdown snapshots (T2a, Friday 2026-09-22).
 *
 * Upgrade from substring-only (toContain) locks:
 *  (1) byte-level sha256 of the snapshot file, and
 *  (2) heading-structure full-equality (all ##/### titles in order).
 * Existing toContain assertions in strategy-discipline / governed-l2-metrics tests
 * remain untouched. Snapshots themselves are NOT rewritten (no-rewrite ruling).
 * Upgrade procedure: devclaw/docs/contracts/VENDORED_CONTRACT_STANDARD.md §(c).
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const load = (rel: string): string =>
  readFileSync(fileURLToPath(new URL(`./fixtures/${rel}`, import.meta.url)), "utf-8");

const headings = (source: string): string[] =>
  source.split("\n").filter((line) => /^#{1,3} /.test(line));

const sha256 = (source: string): string =>
  createHash("sha256").update(source).digest("hex");

describe("mem-v780-contract-section6.snapshot.md — byte + structure lock (T2a)", () => {
  const source = load("mem-v780-contract-section6.snapshot.md");

  it("byte sha256 matches embedded expectation", () => {
    expect(sha256(source)).toBe(
      "3f4f3275022efcf846a17c20701d8b0ebddfe5c716504952941950aeb96b3737"
    );
  });

  it("heading structure is locked (full equality, order-sensitive)", () => {
    expect(headings(source)).toEqual([
      "## 3. hit / avoided writeback (host-driven, at run settlement)",
      "## 6. v7.8.0 additive extension（双侧卡存储 + 策略组合框架）",
      "### 6.1 cardType 维度（schema + 查询）",
      "### 6.2 注入格式（✅ 行 + 双侧头）",
      "### 6.3 回写扩展（lifecycle，§3 扩展字段）",
      "### 6.4 T2 占位",
    ]);
  });
});

describe("mem-v780-strategy-cards-design.snapshot.md — byte + structure lock (T2a)", () => {
  const source = load("mem-v780-strategy-cards-design.snapshot.md");

  it("byte sha256 matches embedded expectation", () => {
    expect(sha256(source)).toBe(
      "faaf41c359a64d319f4fd9884f9c8f015927fb40febfac109707e0449b167277"
    );
  });

  it("heading structure is locked (full equality, order-sensitive)", () => {
    expect(headings(source)).toEqual([
      "# claw-mem v7.8.0 详细设计 — 双侧卡存储 + 策略组合框架",
      "## 0. 目标与非目标",
      "## 1. 现状实测（2026-09-13，逐件实读）",
      "## 2. T1 success_strategy_card 存储支持（P0，接口定稿 = rsi 消费契约）",
      "### 2.1 Schema（additive，同 strategy 族 + cardType 判别）",
      "### 2.2 查询/注入面扩展（向后兼容为硬约束）",
      "### 2.3 rsi 消费契约（签名稳定性承诺）",
      "### 2.4 契约文档同步",
      "## 3. T2 状态驱动检索键（P1，接口占位）",
      "## 4. T3 记忆策略组合框架（P1，CLC 方法论）",
      "### 4.1 策略槽位显式化（保什么 × 存哪里 × 何时退役）",
      "### 4.2 因子实验评估协议（可测量；机制引用 CLC，仅方法论）",
      "## 5. T4 卡六维生命周期字段（P2，additive 不造数）",
      "## 6. 冻结面",
      "## 7. 测试计划（≥20）",
      "## 8. 裁决项 / 开放问题",
    ]);
  });
});
