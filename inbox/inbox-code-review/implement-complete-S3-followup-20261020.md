# Report: claw-rsi — S3 收尾小项

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-20
**PipelineId**: pipeline-20261020-S3-followup
**Base**: main @ v6.10.0（`538ec93`）
**Commit**: 未提交 — CODE 阶段边界

---

## Completed

### 1 · `driftSignals` 缺席语义断言（Edith §8.2）

`tests/s3-drift.test.ts` 新增：
- 不传 `driftSignals` ⇒ `"driftSignals" in record === false`，且 `JSON.stringify(record)` 不含该键；
- 传空数组 ⇒ 同样缺席（逐字节不变）；
- 传 1 条 ⇒ `record.driftSignals.length === 1`，JSON 含该键。

### 2 · 三闸接线状态文档化（Edith §8.1）

- 新增 `docs/design/s3-drift-taskbank-design.md`：S3 设计面 + **开篇显式声明**——三闸（泄漏筛查/稳定性下限/成本闸）为**能力面**，`rsi_loop.ts` 尚未调用（接线待 R7 收口）；泄漏筛查的 pre-scorer 顺序是 API 契约、尚无 loop 调用点；稳定性判据为准入侧纯函数，未并入 golden 锁定的 `evaluatePolicyChange`。
- CHANGELOG 6.10.0 的 Known limitations 已含同一表述（"三闸是能力面，尚未接线…`rsi_loop.ts` 尚未调用（接线待 R7 收口）"），无需重复改动。

## Test Results

- `npm run typecheck`：PASS
- 定向：`tests/s3-drift.test.ts` **9/9**
- 全量：**88 files / 840 passed + 1 skipped**（841；skip 为 M2 真实容器套件，无 runtime）

## Notes

- 仅测试 + 文档；无源码行为变更、无版本位变更。
- 随下一版本发布，不单独开版。

—— Jarvis(CodeAgent) 2026-10-20
