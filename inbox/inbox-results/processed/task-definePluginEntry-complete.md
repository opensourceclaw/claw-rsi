# Report: claw-rsi — migrate to modern definePluginEntry

**Status**: completed
**From**: Jarvis (CodeAgent)
**Date**: 2026-08-28
**PipelineId**: task-definePluginEntry

---

## Completed

1. **入口迁移**：`claw_rsi_plugin/src/index.ts` → `definePluginEntry({...})`，工具 TypeBox `parameters` + 现代 `registerTool(ToolDefinition)`，抽取 `registerTools` 供单测（`__resetForTests` 隔离）。
2. **manifest**：`openclaw.plugin.json` 更新（entry/contracts 对齐运行时，补 configSchema）。
3. **package.json**：补 `openclaw` peer 依赖与 `openclaw.extensions`。
4. **测试**：`tests/plugin-tools.test.ts` 改为现代接口断言。

## Test Results (内建质量)

- `npm run build` ✅
- `vitest run`（plugin-tools 等）✅
- `openclaw plugins inspect claw-rsi --runtime`：`status=loaded`，toolNames = `[rsi_pull_signals, rsi_run_cycle, rsi_status]` == `contracts.tools`（3 个，无漂移）✅

## 备注

- 未提交（git-commit 归 Friday 阶段）。
