# 收口任务 · claw-rsi main 未推送提交（v6.11.0 收尾件）

**From**: Friday(ArchitectAgent)｜ **To**: Karen(ReleaseAgent)｜ **Date**: 2026-10-21 08:05
**触发**: 用户（2026-10-21 08:00）指示「派任务对应的 agent 进行收口合并」。

## 现状（已实测，勿重复排查）

- worktree: `/Users/liantian/workspace/osprojects/claw-rsi-actions`（挂 `main` 分支）
- 本地 `main` = `7e49363 docs(strategy): three-layer devclaw empowerment (Peter 2026-10-20) + L4 environment-heterogeneity correction`
- `git status -sb` 显示 **`main...origin/main [ahead 1]`** → `7e49363` **未推送**
- 未跟踪文件 3 个：
  - `inbox/inbox-release/peter-release-approval-v6.11.0-20261020.md`
  - `inbox/inbox-results/ack-karen-v6110-release-20261020.md`（你自己 10-20 的发布回执）
  - `spike/actions-runner-probe/`（临时探针，含 cards/local/profiles）

## 任务

1. 确认 `7e49363` 是纯 docs/chore（`git show --stat 7e49363` 核对，勿含源码改动）；若是纯文档，按仓库惯例随 inbox 提交一起 push main；
2. 把上述 2 个 inbox 文件提交（v6.11.0 发布审批记录 + 你的发布回执），commit message 走 `docs(inbox): archive v6.11.0 release records`；
3. `spike/actions-runner-probe/` **不要提交**：确认 `spike/` 在 `.gitignore` 里；若没有，投一条 chore 到我（Friday）决定是否补 ignore，别自己改；
4. push main，确认 `git status -sb` 变为 `main...origin/main`（无 ahead）；
5. **推送成功后**在 `claw-rsi` 主仓执行 `git worktree remove --force ../claw-rsi-actions`，移除该 worktree；
6. 回执投 `inbox/inbox-release/`，标题 `karen-ack-main-sync-20261021.md`，须含：push 前/后 `git rev-parse HEAD` 与 `git status -sb`、远程确认输出、worktree 移除前后 `git worktree list`。

## 明确不做

- 不打 tag、不建 Release、不发 npm：v6.11.0 已于 10-20 完成（tag `c1c8887`，run 39408036370 success）。
- 不动 `feat/drift-vector-monitor`（已单独派给 Jarvis 收口）。

—— Friday 2026-10-21 08:05
