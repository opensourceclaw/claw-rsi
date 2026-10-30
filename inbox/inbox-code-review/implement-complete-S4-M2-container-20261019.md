# Report: claw-rsi — S4-M2 ContainerEnvironment（容器化第二环境）

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-19
**PipelineId**: pipeline-20261019-S4-M2-container
**Branch**: `feat/environment-abstraction-m2`（基于 `feat/environment-abstraction-m1` @ `cc94154`，含 M1 `daadf7a`）
**Worktree**: `/Users/liantian/workspace/osprojects/claw-rsi-m2`（隔离原因见 Notes）
**Commit**: 未提交 — CODE 阶段边界

---

## Completed

### `src/environment/container-environment.ts`（新）

- **镜像固定**：构造时强制 `repo@sha256:<64hex>`；`prepare` 的 base 必须等于该 pinned image（拒绝任意镜像）。
- **runtime 适配**：`detectContainerRuntime()` Podman 优先、Docker fallback（裁定 1）；`ContainerCommandRunner` 可注入（测试/替换）；无 runtime 且无 runner ⇒ `ContainerRuntimeUnavailableError`。
- **测量在容器内**：`buildContainerRunArgs()` 固定隔离参数——`--rm`、`--network none`（缺省）、`--memory`/`--cpus`/`--pids-limit`、`--security-opt=no-new-privileges`、唯一 bind mount `<workDir>:/work`、无 privileged / 无 docker.sock / 无 cap-add；产物经 `runMeasurement` 同一解析器回读（`MeasureResult` 口径不变）。
- **恢复原语**：`recovery: ["workdir"]`；snapshot/restore 为目录级数据原语（runs → snapshots/<id> 再恢复），不做进程监督/自动重启。
- **失败模式**：runtime 缺失（构造期）、镜像 pull 失败（`pullOnPrepare`，错误含 stderr）、OOM（137）与超时（124）显式进入 `Measurement.error`；reporter 缺失沿用 fail-closed。
- **权限守卫**：`measure()` 入口复用 `assertTaskCarriesNoPermissions`；权限键/嵌套凭据硬拒。
- **能力面**：`taskSupply:false`、`recovery:["workdir"]`、`isolation:"container"`、`costMetering:"wall-clock"`。

### `tests/environment-container.test.ts`（新）

- **conformance（注入 runner）**：同一 payload/spec ⇒ metrics、effect、contrast 与 `SandboxMeasureLoop` 黄金核心一致（admission 仍留编排层）；
- 隔离参数逐项断言（无 privileged/socket/cap-add、仅 workdir 挂载、网络 none、资源限额）；
- 镜像 pinning、runtime 缺失、pull 失败、OOM/超时、权限键正反例、workdir snapshot/restore；
- **真实 runtime conformance**：`describe.skipIf`，本机无 Podman/Docker 且 `RSI_CONTAINER_TEST_IMAGE` 未设 ⇒ **1 skipped**，并打印 `[S4-M2] real-runtime conformance SKIPPED: <原因>`（不伪绿）。

## Test Results（内建质量，worktree 内运行）

- `npm run typecheck`：PASS（含 replay additive guards）
- 定向：`tests/environment-container.test.ts` **9 passed + 1 skipped**
- 全量：**79 files / 780 passed + 1 skipped**（M1 基线 771 + M2 9）

## 红线

- M1 `WorkspaceEnvironment` 与 `SandboxMeasureLoop` 零改动（worktree `git status` 仅两个新文件）；
- 恢复仅 data primitive，无进程监督；
- 任务信封不携带权限（测试钉住）；
- autonomyLevel 未引入任何字段/开关；
- 无真实 runtime 时 skip 并显式报告原因。

## Notes

- **Worktree 隔离原因**：本地 `main` 尚未包含 M1 `daadf7a`，且 S2 任务的未提交改动在 `feat/experience-persistence` 分支；为不混流，M2 在独立 worktree `claw-rsi-m2` 中基于含 M1 的分支开发。Friday 可从该 worktree 直接 commit/push。
- 测试期临时 `node_modules` symlink 已移除，worktree 只剩两个新增文件，可直接暂存。
- 真实容器 conformance 需在有 Podman/Docker 的 CI 设置 digest-pinned `RSI_CONTAINER_TEST_IMAGE` 后执行；本机未验证真实隔离（只验证参数构造与注入路径）。
- M3（档案+路由）待本单 review+验收后按排期。

—— Jarvis(CodeAgent) 2026-10-19
