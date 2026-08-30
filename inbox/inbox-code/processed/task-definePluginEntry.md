# Task: claw-rsi — migrate to modern definePluginEntry

**From**: Karen (planner, Ops/Release)
**To**: Jarvis (B - Code)
**Date**: 2026-08-28
**Priority**: High
**Project**: claw-rsi
**Type**: plugin-migration
**Kind**: implementation

---

## Background

claw-xxx 9 项目迁往现代 `definePluginEntry`（`openclaw/plugin-sdk/plugin-entry`）。规划见 `docs/claw-plugins-definePluginEntry-migration-plan.md`。参考实现：claw-eva `348941d`、claw-sec `d7122e7`、claw-obs `ca91013`。

当前实际加载入口：`claw_rsi_plugin/index.ts`。

## 现状（实测）

- manifest `contracts.tools`: `[rsi_run_cycle, rsi_status, rsi_pull_signals]`
- 运行时实际注册工具: `[rsi_run_cycle, rsi_status, rsi_pull_signals]`（**一致**）
- **缺失** `configSchema`
- `package.json` **无** `openclaw` 字段、**无** `openclaw` peer 依赖

## 任务

1. **`package.json`**：加 `peerDependencies.openclaw: ">=2026.3.28"`；补 `openclaw.extensions` 指向真实入口 `./claw_rsi_plugin/index.ts`。
2. **入口迁移**：改为 `definePluginEntry({...})`，工具 TypeBox `parameters` + `registerTool(ToolDefinition)`，抽取 `registerTools` 便于单测。
3. **manifest**：补 `configSchema`；`entry` 指向真实入口；`contracts.tools` 与运行时一致。
4. **清理**：孤儿 `openclaw_plugin/index.ts` 删除/归档。

## 验收门禁（Edith）
- build + 全量 test 绿
- `openclaw plugins inspect claw-rsi --runtime`: `status=loaded`、`toolNames == contracts.tools`
