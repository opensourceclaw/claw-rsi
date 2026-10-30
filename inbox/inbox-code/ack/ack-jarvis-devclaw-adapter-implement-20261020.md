# Ack: devclaw-pipeline 导入适配器（正式实现）

**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-10-20
**Task**: `inbox/inbox-code/implement/task-jarvis-devclaw-adapter-implement-20261020.md`
**Branch**: `feat/devclaw-adapter`（基于 main `e972ace`，v6.10.x）

---

## Commit 列表

**未提交** — CODE 阶段边界（Friday 收口）。本单改动：

- `src/interop/devclaw_adapter.ts`（新）：双向映射层 + 字段映射表 + 批次构造
- `src/index.ts`：导出新 API（additive）
- `tests/devclaw_adapter.test.ts`（新）：11 例
- `claw-graph/tests/devclaw-pipeline-adapter-idempotency.test.ts`（新）：2 例
- 运行器（spike 目录，未跟踪）：`claw-graph/spike/devclaw-pipeline-adapter/adapter.mjs`、`claw-rsi/spike/devclaw-adapter/consume.mjs`

## 1 · 映射层（字段表见代码注释 `DEVCLAW_FIELD_MAP`）

- **claw-rsi run ledger → devclaw pipeline-state**：`runId→pipelineId(rsi-<runId>)`、`outcome→stages.CYCLE.status`、`proposalId/provenance→notes+_adapter`；不含 trajectory 字段。
- **devclaw pipeline-state → ExecutionTrajectory**：
  - `strict`：要求 raw 四字段（与 S2 适配器同契约）→ 今日语料 **0/16**；
  - `derived`：从 `stages/currentStage/stage/stageHistory/subStageHistory/subStages` 派生 stdout，`config` 由真实字段组装；`errors/files` 仅在有源时使用，否则**显式空**（不造失败/文件内容）。
- **批次**：`buildDevclawImportBatch()` 去重 tag、确定性排序、gateDocs 透传；重复输入深等。
- **幂等**：claw-graph `importRunLedger` 二次导入同一批次 ⇒ 全部 `unchanged`、`opsIssued=0`（新测试钉住）。

## 2 · 首批语料（实测，非估算）

**图（claw-graph）**：16 份 pipeline-state **16/16 导入**、0 error/unsupported；**53 nodes / 15 cross-run depends-on edges / 62 gate-doc artifacts**。

**claw-rsi（devclaw 语料）**：
- 记录 16；strict 合格 **0/16**（四字段全缺）；derived 合格 **16/16**；
- 经验卡片 **0 张**（无失败/门禁结构化事件，卡片覆盖 **0%**）；
- trajectory monitor 信号 **0**；behavior drift 样本 **0** → 基线显式 **insufficient-data**（不是零漂移）。
- 合成自测（非 devclaw，证明接线）：3 张 unverified 卡 + 强制重验提示；漂移正反例 1/0。

## 3 · 测试结果

- claw-rsi：`npm run typecheck` PASS；`devclaw_adapter.test.ts` **11/11**；全量 **89 files / 851 passed + 1 skipped**。
- claw-graph：`npm run typecheck` PASS；新幂等测试 **2/2**；全量 29/30 files 通过，**1 例既有性能测试**（40 runs <200ms）本次跑出 387ms，**隔离复跑 14/14 通过** —— 计时抖动，非本次改动引入。
- 漂移不误报：稳定 stage 派生 stdout ⇒ 0 信号；稳定任务序列 ⇒ 0 漂移（测试钉住）。

## 4 · 差距清单（需 devclaw 侧）

1. `stdout/errors`：无结构化执行日志；派生 stdout 只有阶段行，无法产生失败层卡片；
2. `files`：无文件清单来源（显式空）；
3. 门禁回执是 markdown，非轨迹事件；typed 门禁边需 claw-graph 谓词/registry 裁定；
4. 需要：devclaw 每 run 的结构化 execution-log 导出（stdout/errors + files + config）。

## 5 · 红线

只读 devclaw；角色分工/Peter 终审权未触碰；两治理域不合并；卡片 unverified 起步；漂移只读；无源不造（errors/files 空即空，0 卡如实上报）。

—— Jarvis(CodeAgent) 2026-10-20
