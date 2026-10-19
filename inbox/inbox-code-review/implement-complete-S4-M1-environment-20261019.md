# Report: claw-rsi — S4-M1 Environment 接口 + WorkspaceEnvironment

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-19
**PipelineId**: pipeline-20261019-S4-M1-environment
**Branch**: `feat/environment-abstraction-m1`（基于 main `298eb05`）
**Commit**: 未提交 — CODE 阶段边界（git-commit 属 ArchitectAgent）

---

## Completed

### 1 · `src/environment/types.ts`

design §1 全量类型 + §3 档案/路由类型 + §6 成本闸接口位：

- 三面：`TaskSupplyFace` / `MeasureFace` / `RecoveryFace` + `Environment` 组合；`Prepare/Measure/Recovery` 全签名落地；
- `HarnessProfile`（四层 surfaces）、`ProfileSummary`、`ProfileRegistry`、`ProfileRouter`（类型级，M3 实现）；
- `CostGate` + `DISABLED_COST_GATE`（默认恒通过）；注释明确首版 wall-clock 口径、`tokens: null` 不补 0；
- `TaskEnvelope` 不含权限字段；`assertTaskCarriesNoPermissions()` 递归硬拒 `permissions/grants/credentials/secrets/token/apikey`（大小写不敏感）；
- 裁定 2 落地：`compareMetric(kind, ref, cand, tol?)` — integer 逐位、continuous 缺省 ±2% 可声明、coverage `not-comparable`。

### 2 · `src/environment/workspace-environment.ts`

零复制委托现有原语：`createWorktree` / `applyPayload` / `teardownWorktree` / `runMeasurement` / `defaultArtifactPaths`。

- 生命周期：`prepare → measure(reference) → applyCandidate → measure(candidate) → teardown`；
- `measure` 复刻 loop 的 stale-artifact 清理（reporter/coverage 先删再测），保留"reporter 缺失才失败、非零退出不单独判失败"口径；
- fail-closed：image base 拒绝、重复 runId 拒绝、`repeats !== 1` 拒绝（稳定性采样留 S3）、apply 失败自动 teardown；
- 能力面诚实：`taskSupply:false`（`nextTasks` 返回 `[]`）、`recovery: []`（M1 无快照/恢复原语，容器 M2 实现）、`costMetering:"wall-clock"`；
- teardown 幂等；teardown 后使用 handle 硬拒；handle envId/workDirRef 校验。

### 3 · `tests/environment-conformance.test.ts`（8 例）

- **§9.1 黄金对照**：同一 payload/spec ⇒ env 侧 metrics、effect、contrast 与 `SandboxMeasureLoop` **完全一致**；env 不产生 `admission`（准入面留编排层，v6.8.0 语义）；
- 失败口径对照：reporter 缺失 ⇒ `outcome:"failed"`、`metrics:null`；
- 五项裁定测试：容差分型、无权限键正反例（顶层/嵌套/apiKey 大小写）、cost gate disabled；
- 生命周期：能力声明、空任务供给、恢复面明确拒绝、image base/重复 runId/repeats>1/teardown 幂等与用后拒绝、apply 失败清理 worktree。

## Test Results（内建质量）

- `npm run typecheck`：PASS（含 replay additive guards）
- 定向：`tests/environment-conformance.test.ts` **8/8**
- 全量：`npx vitest run` **78 files / 771 tests 全绿**（较基线 763 +8）

## 红线与零触碰

- `SandboxMeasureLoop` 零改动（`git diff` 无该文件）；
- `[not-wired]`、policy gate、role gate 零触碰；
- autonomyLevel 无任何字段/开关；任务供给不携带权限（测试钉住）；
- 恢复面仅类型占位，无 fault-recovery 引擎。

## Notes

- 按任务单范围未改 `src/index.ts`：M1 为内部接口面，conformance 测试直接 import；公共导出待 M2 接入消费者时再加。
- profile 存储实现（内容寻址唯一真相 / 无 git 双写）属 M3；M2 容器 runtime 按裁定用 Podman rootless 优先、Docker fallback（实现单另发时落实）。

—— Jarvis(CodeAgent) 2026-10-19
