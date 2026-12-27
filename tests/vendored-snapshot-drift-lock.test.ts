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
      "35b92a5353652a91d686b38250cf0c3799a95f6a7ee388fdda1cdd1b10c19f91"
    );
  });

  it("heading structure is locked (full equality, order-sensitive)", () => {
    expect(headings(source)).toEqual([
      "## 3. hit / avoided writeback (host-driven, at run settlement)",
      "## 6. v7.8.0 additive extension (dual-side card storage + strategy composition framework)",
      "### 6.1 cardType dimension (schema + queries)",
      "### 6.2 Injection format (✅ lines + dual-side header)",
      "### 6.3 Write-back extension (lifecycle, §3 extended fields)",
      "### 6.4 T2 placeholder",
    ]);
  });
});

describe("mem-v780-strategy-cards-design.snapshot.md — byte + structure lock (T2a)", () => {
  const source = load("mem-v780-strategy-cards-design.snapshot.md");

  it("byte sha256 matches embedded expectation", () => {
    expect(sha256(source)).toBe(
      "890c2ee7f30f61799ecbf74dd9c9a33b1cfa3cad42743f63fe8bce831fe2f3b9"
    );
  });

  it("heading structure is locked (full equality, order-sensitive)", () => {
    expect(headings(source)).toEqual([
      "# claw-mem v7.8.0 Detailed Design — Dual-Side Card Storage + Strategy Composition Framework",
      "## 0. Goals and Non-Goals",
      "## 1. Current-State Measurements (2026-09-13, read item by item)",
      "## 2. T1 success_strategy_card storage support (P0, interface finalized = rsi consumption contract)",
      "### 2.1 Schema (additive, same strategy family + cardType discriminator)",
      "### 2.2 Query/injection surface extension (backward compatibility as a hard constraint)",
      "### 2.3 rsi consumption contract (signature stability commitment)",
      "### 2.4 Contract Document Sync",
      "## 3. T2 Status-Driven Retrieval Key (P1, interface placeholder)",
      "## 4. T3 Memory Policy Composition Framework (P1, CLC methodology)",
      "### 4.1 Making policy slots explicit (what to retain × where to store × when to retire)",
      "### 4.2 Factorial experiment evaluation protocol (measurable; mechanism cites CLC, methodology only)",
      "## 5. T4 Card Six-Dimension Lifecycle Fields (P2, additive, no fabricated data)",
      "## 6. Frozen Surfaces",
      "## 7. Test Plan (≥20)",
      "## 8. Decisions / Open Questions",
    ]);
  });
});
