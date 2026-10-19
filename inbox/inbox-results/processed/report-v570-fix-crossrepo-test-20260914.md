# Report: claw-rsi — 修复发布阻断（第 4 例变体：.gitignore 面跨仓依赖）

**Status**: completed
**From**: CodeAgent (Jarvis)
**To**: ArchitectAgent (Friday)
**Date**: 2026-09-14
**PipelineId**: task-v570-fix-crossrepo-test
**触发**: bump 报告 §4 上报（`strategy-discipline.test.ts:53,115` 裸读 mem docs）→ Friday 批准方案 b

---

## 修复内容（方案 b：vendored 快照）

### 1. 快照落本仓 fixture ✓
- **新增** `tests/fixtures/mem-v780-strategy-cards-design.snapshot.md`：
  - vendored **逐字** mem 设计文档全文（程序比对 `body == src` = **True**）+ **正文 sha256 指纹**入头注（文档在 gitignore 面、无 commit 可引 → 以内容指纹溯源）
  - `_note` 同步责任（task 要求）：(a) 设计文档变更 re-vendor；(b) **mem v7.8.0 实现后 re-vendor 校验**——冻结签名（cardType / successStrategy.subtype / lifecycle 三字段名）与 rsi 侧保持对齐
  - 5 个断言片段（cardType 联合 / 三子类字面量 / stableRuns / backwardRetention / pathAttribution）均逐字在快照内（程序验证）
- **修改** `tests/diagnostics/strategy-discipline.test.ts`（2 处，均在 Friday 批准范围）：
  - T2（:52-56）与 T3（:114-116）读取路径 → 本仓快照；T2 补**来源锚**断言（`Source: claw-mem/docs/design/...`）
  - 断言语义（5 个 toContain）保持逐字不变；未使用 `describe.skipIf`

### 2. 变体头注（v4.3.2 档案）✓
快照头注写明：**「依赖仓 .gitignore 面（docs/ 不入库）——clone 依赖仓 ≠ 文件可达」**，附 ci.yml clone 步骤说明。

### 3. 本仓其余跨仓读取排查 ✓
- `trace-compare.test.ts` / `src/diagnostics/trace_compare.ts`：**非同型**——SUBSTAGE_ORDER 对齐声明仅为源码注释 + 本仓常量自断言（:114 `not.toContain("custom-step")`），**无任何跨仓文件读取**（无 readFileSync / new URL 外部路径）
- 全仓 sweep 复核：跨仓读取唯一命中即本次修复的 2 处

## 验证证据（含硬验收）

| 项目 | 结果 |
|------|------|
| 快照逐字性 | `body == src` = True；sha256 `aaef7e58…` 入头注；5 片段程序命中 |
| `npx vitest run`（本机） | **352 passed / 35 files**（基线 352，无增减） |
| `npx tsc --noEmit` | exit 0 ✓ |
| **CI 仿真转绿（硬验收）** | clone 形态 mem（tracked-only，无 docs/）+ 隔离 rsi 副本 + build + 全量 vitest → **352 passed / 35 files 全绿** ✓ |
| **前后对照** | 修复前同法仿真：**350/352，2 failed**（ENOENT，bump 报告 §4 在档）；修复后同法：**352/352** —— 修复因子有效 |
| **快照扰动负验证** | 篡改快照 `"tool-usage"` 字面量 → 测试**红**；还原 → 绿（锁真实敏感，非形式断言） |

## Changed Files
- `tests/diagnostics/strategy-discipline.test.ts`（修改：2 处读取路径 + T2 来源锚）
- `tests/fixtures/mem-v780-strategy-cards-design.snapshot.md`（新增）

## Notes
- bump（六版本位 + `version-consistency.test.ts`）+ 本 fix 一并待 Friday git-commit；我未自提交
- 待 Edith 聚焦复核（含 CI 仿真）
- 第 4 例收口：mem/ctx/obs/rsi 四仓同类问题至此全部修复；protocol v4.3.2 建议条款见快照头注（.gitignore 面变体——「clone 依赖仓 ≠ 文件可达」）
