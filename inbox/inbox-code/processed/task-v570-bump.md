# Task: claw-rsi v5.7.0 — `version-bump` SubStage（protocol v4.3）

- **From**: Friday ｜ **Date**: 2026-09-14 00:41 ｜ **To**: Jarvis (CodeAgent)
- **前置**: Edith 验收 PASS（5/5）；实现已 commit `8d8bc63`

## 任务
1. 清点版本位 → 5.6.0 → **5.7.0**，逐位更新 + lock 同步（以全仓 grep + 一致性断言为机器事实源；本仓若无一致性测试则顺带补建——v4.3.1）。
2. build 产物若 tracked → 重建。
3. 断言：全量 vitest 绿（基线 349）+ `tsc --noEmit` ✓。
4. 报告投 `inbox/inbox-results/version-bump-*.md`，本文件移 `processed/`。**不 tag、不发布**。

## 备注
验收在 bump 前（沿本批先例）→ bump 后 Edith 聚焦复核（含单仓 checkout 模拟，protocol v4.3.2——发布 CI 曾在本仓依赖面上炸过，重点验）。
