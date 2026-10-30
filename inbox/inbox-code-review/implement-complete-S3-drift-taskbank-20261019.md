# Report: claw-rsi — S3 时间戳任务库 + 漂移检测 + 准入三闸

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-19
**PipelineId**: pipeline-20261019-S3-drift-taskbank
**Branch**: `feat/drift-taskbank`（基于 main `e84cab1`，v6.9.0）
**Worktree**: `/Users/liantian/workspace/osprojects/claw-rsi-s3`（M3 未提交改动在另一 worktree，避免混流）
**Commit**: 未提交 — CODE 阶段边界；建议分三批 commit

---

## Completed

### 1 · 时间戳任务库 v1（T-BANK）

`src/environment/task-bank.ts` — `JsonTaskBank implements TaskSupplyFace`：

- 任务记录：`admittedAt` / 可选 `difficulty`（初测基线，无基线不打分）/ `regime` / `reveal` / `origin`；
- `nextTasks(query)`：`notBefore` temporal-reveal gate（**无 reveal 的任务无法满足门，排除；绝不臆造时间**）、regime 精确过滤、按 admittedAt 稳定排序、limit；
- `.devclaw/rsi-task-bank.json` 原子写（temp+rename）；畸形/缺失容错读；重复 taskId 拒绝；入口复用无权限键守卫。

### 2 · 漂移检测（T-DETECT）

- `src/diagnostics/trajectory_monitor.ts`：repeat（同文 ≥3 次）/ stagnation（no-progress 标记）/ budget（显式耗尽或 steps ≥ budget）三类确定性信号；**纯读**，不写 ledger、不改测量。
- `src/diagnostics/behavior_drift.ts`：按 regime 分组、按时间排序，比较连续两个窗口的成功率变化（缺省阈值 0.3）与主导成功模式变化；确定性排序，短序列不触发。
- `cycle-evidence.ts` 增 `driftSignals`（additive，缺省/空 ⇒ 键省略）。

### 3 · 准入三闸（T-LEAK / T-STAB / T-COST）

- **泄漏闸**（`evolution/leakage_critic.ts`）：规则+启发式（benchmark 标记 + run/task/session/timestamp 特异模式），**scorer 之前**筛选；命中者保留在 `flagged` 供审计，**不静默丢弃**。
- **稳定性下限**（`sandbox/stability.ts`）：重复测量按指标取中位数；`δ_observed` = 重复样本的 (p95−p5)/2（分位数，<2 样本 ⇒ null，冷启动）；判据 `ΔS >= −δ_observed`；`Measurement.repeatSamples` additive。
  - `WorkspaceEnvironment` 与 `ContainerEnvironment` 均支持 `repeats > 1`（逐步清产物、任一次失败 fail-closed、总 wall-clock）。
- **成本比例闸**（`environment/cost-gate.ts`）：`ΔCost <= β0 + β1·max(ΔS,0)` 纯计算；`calibrateCostBeta()` 保守包络（无样本 ⇒ null）；**默认仍用 `DISABLED_COST_GATE`**，不启用。

## Test Results

- `npm run typecheck`：PASS
- 定向：task-bank 4 + drift 9 + gates 7 + repeat 3 = **23/23**
- 全量：**85 files / 819 passed + 1 skipped**（820；skip 为 M2 无 runtime 的真实容器套件）
- 因 S3 支持 repeats>1，更新了 M1 conformance 中锁 `repeats=1` 的旧断言（现锁 `repeats=0` 拒绝）。

## 验收映射

- **T-BANK** ✅ 入库存四元数据；notBefore 过滤生效（无 reveal 排除）；跨实例重载。
- **T-DETECT** ✅ 合成漂移/平稳正反例；检测器只读（ledger 内容前后逐字节一致）。
- **T-LEAK** ✅ 任务特异 proposal 在 scorer 前被 flagged/withheld，保留审计。
- **T-STAB** ✅ repeats>1 实测样本 → 分位数 δ；`ΔS >= −δ` 判据；冷启动显式。
- **T-COST** ✅ 公式与 max(ΔS,0) 边界、校准包络正确；默认 disabled 恒通过。
- **回归** ✅ 819 全绿；无源面缺席（difficulty/δ/driftSignals 缺省省略）。

## 红线与 Notes

- autonomyLevel 无任何字段/开关；漂移只读；不确定泄漏标记而非丢弃；新面全 additive。
- **裁定点请 Friday 确认**：稳定性判据实现为**准入侧纯函数**，未改 `evaluatePolicyChange`（π 元策略门，决策表被 golden 锁定）；若意图是并入该门，建议单开任务以免动锁定表。
- 任务库尚未接入 scheduler/run loop（本单范围为第一个 `TaskSupplyFace` 实现）；regime 组织键与 M3 对表在合入后完成。
- M3/S3 分支相互独立；M3 在 `feat/environment-abstraction-m3`（主工作区未提交），S3 在本 worktree。测试期 `node_modules` symlink 已移除。

—— Jarvis(CodeAgent) 2026-10-19
