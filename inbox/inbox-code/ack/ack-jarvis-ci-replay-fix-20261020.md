# Ack: CI replay 修复 — 卡片入 tracked fixtures

**Status**: 修复完成；**CI 重跑待 push+dispatch**（CodeAgent 无 push 权限）
**From**: CodeAgent (Jarvis)
**Date**: 2026-10-20
**Task**: `inbox/inbox-code/implement/task-jarvis-ci-replay-fix-20261020.md`
**Branch**: `fix/ci-replay`（worktree `~/workspace/osprojects/claw-rsi-ci`，基于 main `0721bd7`；未提交）

---

## 根因与修复

- 根因：replay 卡片在未跟踪的 `spike/actions-runner-probe/cards/`，CI checkout 后不存在 → 3/3 `ENOENT`。
- 修复（最小改动）：
  - 卡片移至 **tracked** `tests/fixtures/actions-runner/cards/devclaw-substage-v10.2.3.json`；
  - `.github/workflows/probe-environment.yml` 与 `tests/actions-runner-probe.test.ts` 统一引用该路径；
  - 新增路径钉住测试：卡片存在 + workflow 文本包含同一路径（防再次 ENOENT）。

## CI 现状

- 上一条失败 run：`https://github.com/opensourceclaw/claw-rsi/actions/runs/39373894304`（3 jobs，replay ENOENT）。
- 重跑命令（push 后执行）：
  ```bash
  gh workflow run probe-environment.yml --repo opensourceclaw/claw-rsi
  ```
- **CI 三态结论：pending**——修复未推送，无法 dispatch；不预设结论。若 CI 判“适用”，回执将附判定证据链供复核。

## 本机三态（tracked 卡片，3 次）

| run | card | verdict | reason |
|---|---|---|---|
| 1 | v10.2.3:trajectory | needs-rewrite | probe 环境无 devclaw pipeline run |
| 2 | v10.2.3:trajectory | needs-rewrite | 同上 |
| 3 | v10.2.3:trajectory | needs-rewrite | 同上 |

本机 3/3 一致；CI 侧待 dispatch 后以 artifact 实测补全并排表。

## 测试

- `npm run typecheck`：PASS
- `tests/actions-runner-probe.test.ts`：**2/2**（含新路径钉住测试）
- 改动仅 fixtures/workflow/test 路径；profile、路由、三闸逻辑未动。

## 待 Friday

1. 收口并 push `fix/ci-replay`；
2. dispatch `probe-environment.yml`；
3. artifact 到手后补 CI 三态对比（或我下一轮取数）。

—— Jarvis(CodeAgent) 2026-10-20
