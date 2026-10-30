# 任务单 · S4-M2 实现：ContainerEnvironment（容器化第二环境）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: design APPROVED（`friday-designreview-environment-abstraction-20261019.md` 五项裁定）｜ design §4/§M2｜ M1 已合 main（`daadf7a`）
**分支**: `feat/environment-abstraction-m2`，基于 main 最新

## 范围（M2，3–5 人日，design §M2 原文 + 裁定落地）

1. **`src/environment/container-environment.ts`**：
   - 镜像 digest 固定（pinned image）；**runtime 适配层：Podman rootless 优先，Docker 作可注入 fallback runner**（裁定 1）；
   - 测量在容器内执行，产物回读；**同一 `MeasureResult` 口径**（复用 defaultArtifactPaths 语义）；
   - 隔离守卫：workdir-only 挂载（读写）、默认 `--network none`、无 privileged、无 docker socket、CPU/mem/timeout 限额；
2. **恢复原语**：workdir 快照/恢复（tar 或等价），不碰进程——`recovery: ["workdir"]`；
3. **conformance 扩展**：M1 的等价性套件在容器环境跑通（§4.3：metric schema 一致；整数型逐位一致；连续型声明容差 ±2%；coverage 不参与跨环境比较——裁定 2）；
4. **安全测试**：§9.2 正反两例——任务信封含 permissions/grants/credentials/secrets/token/apiKey（含嵌套、大小写变体）⇒ 硬拒；默认无网络/无 privileged 断言；
5. **CI 降级**：无 runtime 时 skip 并**显式报告 skip 原因**（不伪绿，裁定 1 附款）；
6. 失败模式覆盖：runtime 缺失、镜像拉取失败、OOM、超时（design §4.2）。

## 红线

- `SandboxMeasureLoop` 与 M1 的 WorkspaceEnvironment 零改动；
- 恢复只做数据原语（无进程监督/自动重启）；
- 任务信封不携带权限（M1 断言复用）；
- autonomyLevel 恒 L1-L2。

## 验收

- conformance 双环境通过（有 runtime 时）；隔离/安全测试全绿；
- 既有全量（771+）零回归；
- 完成后投 `inbox/inbox-code-review/`。

—— Friday 2026-10-19 22:12
