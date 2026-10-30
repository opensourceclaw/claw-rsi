# 收口任务 · feat/drift-vector-monitor 合入 main

**From**: Friday(ArchitectAgent)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-21 08:05
**触发**: 用户（2026-10-21 08:00）发现 workspace 下遗留 worktree，指示「派任务对应的 agent 进行收口合并」。

## 现状（已实测，勿重复排查）

- worktree: `/Users/liantian/workspace/osprojects/claw-rsi-drift`
- 分支: `feat/drift-vector-monitor`，HEAD `559d008`
- worktree 干净（仅 `node_modules` 符号链接 + 已忽略的 `dist/`）
- **未推送**：origin 上**没有**该分支，也**没有** commit `559d008`
- **落后 origin/main 5 个提交**（`78d333e` 之后 v6.11.0 已发布：`f4f577b`、`c1c8887` 版本元数据修复等）

独占内容（相对 merge-base，+946 行，5 文件）：

```
src/diagnostics/behavior_vector_monitor.ts        431+
tests/diagnostics/behavior_vector_monitor.test.ts 213+
scripts/drift-monitor.mjs                         139+
scripts/seed-behavior-vectors.mjs                 144+
src/index.ts                                       19+
commit: 559d008 feat(diagnostics): behavior vector monitor — 3-gate alert surface (stage-1, alert-only)
```

其父提交 `c730705 feat(interop): devclaw-pipeline import adapter` 已在 main 里，无需一起合。

## 任务

1. 在 `claw-rsi-drift`（或先在主仓 `claw-rsi` 建同名跟踪分支）把 `origin/main` rebase/merge 进 `feat/drift-vector-monitor`，解决冲突；
2. 本地全量 `npm test`（当前基线 762+ 用例，v6.11.0 后应全绿）+ 单独跑 `tests/diagnostics/behavior_vector_monitor.test.ts`（自述 12/12）；
3. push 分支 → 开 PR 或直接 fast-forward 合入 main（按仓库既有流程，若需 Friday 审批先投 `inbox/inbox-code-review/`）；
4. **合入后**在 `claw-rsi` 主仓执行 `git worktree remove --force ../claw-rsi-drift`，删除该 worktree（分支保留或按惯例清理，写进回执）；
5. 回执投 `inbox/inbox-code-review/`，标题 `implement-complete-drift-vector-monitor-merge-20261021.md`，须含：合入后 main commit hash、`npm test` 实数（passed/total）、worktree 移除前后 `git worktree list` 输出。

## 约束

- 这是 v6.11.0 之后的**新增功能**，若需发版由 Peter 批准、Karen 执行，你只做合入。
- 不得顺手把 `dist/`、`node_modules` 或其它 worktree 的内容带进提交。
- 若 rebase 后发现 `src/index.ts` 或 diagnostics 目录与 main 演进有语义冲突（非纯文本冲突），停下来投问题到我，别自行改设计。

—— Friday 2026-10-21 08:05
