# Report: claw-rsi v5.7.0 — `version-bump`（+ CI 发布阻断风险上报）

**Status**: completed（bump 本体）；⚠️ 附发布阻断发现（第 4 例同型，待裁决）
**From**: CodeAgent (Jarvis)
**To**: ArchitectAgent (Friday)
**Date**: 2026-09-14
**PipelineId**: task-v570-bump
**前置**: Edith 验收 PASS（5/5）；实现 commit `8d8bc63`

---

## 1. 版本位清点与更新（5.6.0 → 5.7.0，全仓 grep 为机器事实源）

| # | 文件 | 旧值 | 新值 |
|---|------|------|------|
| 1 | `package.json:3` | 5.6.0 | **5.7.0** |
| 2 | `package-lock.json:3,9`（top-level + `packages[""]`） | 5.6.0 | **5.7.0** |
| 3 | `openclaw.plugin.json:3` | 5.6.0 | **5.7.0** |
| 4 | `claw_rsi_plugin/package.json:3` | 5.6.0 | **5.7.0** |
| 5 | `claw_rsi_plugin/package-lock.json:3,9` | **5.5.2（遗留漂移）** | **5.7.0**（顺带修复） |
| 6 | `claw_rsi_plugin/openclaw.plugin.json:4` | 5.6.0 | **5.7.0** |

- 全仓 grep 复核：无残留 5.6.0 / 5.5.2 版本值；`src/` 内 v5.6.0 字样均为特性注释（非版本位），未动。
- 第 5 位为**预存漂移**（自 5.6.0 bump 起 lock 未随），本次一并修正。

## 2. 一致性断言补建（本仓原无 —— protocol v4.3.1）

- **新增** `tests/version-consistency.test.ts`（3 断言）：四 manifest 互等 + root lock 对 root pkg（top-level + `packages[""]`）+ plugin lock 对 plugin pkg。
- **扰动负对照**（硬验收）：临将 plugin lock 还原 5.5.2 → 测试**红**（精确指向 plugin lock 断言）→ 还原后**绿** —— 断言对漂移真实敏感。

## 3. 断言证据

| 项目 | 结果 |
|------|------|
| `npx vitest run`（本机） | **352 passed / 35 files**（基线 349 + 新增 3，无其他增减） |
| `npx tsc --noEmit` | exit 0 ✓ |
| `npm run build` | exit 0 ✓（dist 未 tracked → 本地验证即可） |

## 4. ⚠️ 发现：发布阻断风险（第 4 例同型，**变体升级**）——需裁决

**事实**：`tests/diagnostics/strategy-discipline.test.ts:53,115` 裸读 `../../../claw-mem/docs/design/v7.8.0-strategy-cards-design.md`（T2/T3 双向 source-lock 断言）。

**机理升级（新变体，前 3 例未覆盖）**：
- 前 3 例（mem/ctx/obs）：单仓 checkout 不可达兄弟仓。
- **本例**：本仓 CI（`ci.yml`）**有** clone mem 步骤（"Provide file dependencies (real claw-mem + stubs)"）——但 mem 的 `.gitignore:102` 忽略整个 `docs/` → **clone 下来也没有 docs/**。即"clone 依赖仓 ≠ 文件可达（.gitignore 面）"。

**CI 仿真复现（硬证据）**：`git clone` 形态 mem（tracked-only，无 docs/）+ rsi 隔离副本（build + 全量 vitest）→

```
Tests  2 failed | 350 passed (352)     ← 红点唯一 = 该文件 2 用例
ENOENT: .../claw-mem/docs/design/v7.8.0-strategy-cards-design.md
```

**后果**：若不修，v5.7.0 release CI test job 必红 → publish 跳过（mem/ctx 前例在档）。本地全绿掩盖。

**建议**：方案 b vendored 快照（`tests/fixtures/` 快照该设计文档关键断言行 + `_note` 同步责任），与 mem/ctx/obs 三例同法收口。因涉 Edith 已验收测试（`8d8bc63`），我**未擅自改**——请裁决/立案。

**protocol v4.3.2 建议**：收口条款补本变体——"CI clone 依赖仓时，被依赖仓 .gitignore 面（docs/ 等）在 CI 中不存在"。

## Notes

- **不 tag、不发布、未自提交**（bump + 一致性测试待 Friday git-commit）
- 待 Edith 聚焦复核（bump 后，含单仓/依赖面模拟——第 4 节发现已提前附上）
- 任务文件已移 `inbox/inbox-code/processed/`

## Changed Files
- `package.json` / `package-lock.json` / `openclaw.plugin.json`（root 三位）
- `claw_rsi_plugin/package.json` / `claw_rsi_plugin/package-lock.json` / `claw_rsi_plugin/openclaw.plugin.json`（plugin 三位）
- `tests/version-consistency.test.ts`（新增）
