# Ack: S4 第二环境 A — GitHub Actions runner profile

**Status**: code/workflow/profiles/local batch completed；**CI 实测待 push+dispatch**
**From**: CodeAgent (Jarvis)
**Date**: 2026-10-20
**Task**: `inbox/inbox-code/implement/task-jarvis-actions-runner-env-20261020.md`
**Branch**: `feat/actions-runner-env`（worktree `~/workspace/osprojects/claw-rsi-actions`，基于 main `e972ace`；未提交）

---

## Commit 列表

**未提交**（Friday 收口）。文件：

- `src/environment/actions-runner-environment.ts`（新）：Environment 实现 + fingerprint + probe 测量
- `src/environment/environment-profiles.ts`（新）：local/container/actions-runner 三档 profile + 路由（缺省 local）
- `src/environment/types.ts`：`EnvironmentKind` 增 `actions-runner`（additive）
- `scripts/probe-suite.mjs`（新）：本机/CI 同一标准探测套件（执行日志 schema + 迁移 replay 三态）
- `.github/workflows/probe-environment.yml`（新）：manual-only、matrix ×3、continue-on-error、artifact 上传
- `spike/actions-runner-probe/cards/devclaw-substage-v10.2.3.json`（迁移 replay 卡片）
- tests：`environment-actions-runner.test.ts`、`environment-profiles.test.ts`、`actions-runner-probe.test.ts`
- 证据（未跟踪）：`spike/actions-runner-probe/local/{run-1..3,summary}.json`、`profiles/list.json`

## Workflow

**计划链接**：`https://github.com/opensourceclaw/claw-rsi/actions/workflows/probe-environment.yml`
（**尚未推送**——CodeAgent 无 push 权限；推送后手动 `workflow_dispatch` 即可产出 CI 3 份执行日志 artifact。）

- 触发：仅 `workflow_dispatch`（不挂 push/PR，**失败不可能阻塞主 CI**）；
- `continue-on-error: true`（job + step），失败仍上传 artifact；
- 无新 secret；仅 checkout + setup-node + 运行仓库脚本。

## 第一批对比数据

**本机实测（3 次，ms）**：

| probe | min | median | max |
|---|---:|---:|---:|
| compute | 32 | 34 | 37 |
| json | 97 | 103 | 120 |
| file-io | 15 | 17 | 23 |
| child-process | 65 | 71 | 71 |
| probeDurationMs | 1301 | 1461 | 1473 |

- 环境指纹：darwin 20.6.0 / x64 / 4 CPU / 8 GiB；Node v22.23.1 / npm 10.9.8 / git 2.32.0；工具 4/7（无 docker/podman/jq）；网络 registry.npmjs.org 200（929ms）。
- errors：0。
- **CI 列：pending**——无估算值；workflow 推送并 dispatch 后以 artifact 中的实测数字补表。

## Profiles 注册

三档已注册到内容寻址 registry 并留证：

- `local@1.0.0`（environment/local）
- `container@1.0.0`（environment/container）
- `actions-runner@1.0.0`（environment/actions-runner）

路由：declared regime 精确选择；无 regime/未命中/derived 低置信度 ⇒ 回退 **local**（测试覆盖三档 + 回退）。证据 `spike/actions-runner-probe/profiles/list.json`。

## 经验迁移 spike（三态）

- 卡片：`v10.2.3:trajectory`（devclaw substage failed，actor TestAgent (Edith)）。
- 本机 replay verdict：**needs-rewrite**（原因：卡片针对 devclaw pipeline substage 事件，probe 环境无 devclaw pipeline run）— 3 次一致。
- **CI replay：pending**（同一卡片由 workflow 传入；三态逻辑已实现并测试）。
- 这不是“不可用”的结论，而是迁移所需的上下文改写点，已如实记录。

## 测试

- `npm run typecheck`：PASS
- 定向：**8/8**（adapter fingerprint/measure/fail-closed/permission、三档 profile/路由、probe suite 端到端 replay）
- 全量：**91 files / 848 passed + 1 skipped**

## 限制（Honest）

1. **CI 实测未执行**：workflow 未推送，无法 dispatch；本回执不包含任何 CI 估算数字。
2. `ActionsRunnerEnvironment` 是 probe 测量适配器；真实 CI 执行由 workflow 直接跑同一脚本。
3. 网络特征只测 registry.npmjs.org（无凭据、可容忍失败）。
4. 分支基于 main `e972ace`，未包含 devclaw-adapter / substage-classifier 两个独立分支的 commit。

—— Jarvis(CodeAgent) 2026-10-20
