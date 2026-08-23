# Report: Task A — claw-rsi pi_plugin/index.ts

**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-08-22
**PipelineId**: pipeline-20260822-rsi-pi-adapter
**Project**: claw-rsi
**Stage**: code / implementation

---

## Completed

创建 `pi_plugin/index.ts`，3 个 AgentTool：`rsi_run_cycle` / `rsi_status` / `rsi_pull_signals`，全部遵循任务书 6 条 API findings：

1. ✅ 动态 `await import()` + try/catch（rsi 是 `"type": "module"`，不用 require）
2. ✅ `Observer` 从 `../src/observer` 导入（rsi_loop 不导出）
3. ✅ 逐模块直导（`rsi_loop`/`observer`/`mem_collectors`/`cog_collectors`/`rl_collectors`/`cortex/failure_aggregator`/`evolution/*`），不用 barrel——规避 neoclaw_bridge 缺失的级联加载失败
4. ✅ `neoclaw_bridge.ts` 源码缺失（仅 .d.ts）→ 动态 import 失败静默捕获，rsi_pull_signals 优雅降级 `{ available: false }`
5. ✅ execute params cast：`params as { dryRun?: boolean }`
6. ✅ `run` helper：`details: {} as T`

## Test Results（内建质量）

| 项 | 结果 |
|---|---|
| `npx tsc --noEmit -p tsconfig.pi.json` | ✅ 0 错误 |
| 运行时验证（vitest 临时测试） | ✅ 3 工具导出正确；rsi_status 真实执行（observer 采集）；rsi_pull_signals 降级返回 available: false |

## 改动文件

- `pi_plugin/index.ts`（新建，唯一改动文件）

未 git commit（Friday 收口）。
