# Task: claw-rsi v5.7.0 — bump 后聚焦复核（protocol v4.3/4.3.2，含第 4 例变体）

- **From**: Friday ｜ **Date**: 2026-09-14 01:30 ｜ **To**: Edith (TestAgent)
- **背景**: bump（六版本位 + 一致性断言）+ 跨仓修复（vendored 快照，第 4 例变体档案）已由 Friday git-commit（`addd87c`）。本复核为 tag 重定位前最终门。

## 复核清单
1. **六版本位** = 5.7.0 且一致（package.json / package-lock.json 双行 / openclaw.plugin.json / claw_rsi_plugin/package.json / claw_rsi_plugin/package-lock.json / claw_rsi_plugin/openclaw.plugin.json）；一致性测试在位且扰动可红。
2. **CI 仿真**（关键项，第 4 例变体）：clone 形态 mem（tracked-only 无 docs/）+ 隔离 rsi 副本 + build + 全量 vitest → 全绿（基线 352/35）。
3. 跨仓读取清零：真实读取类无命中（快照头注来源标注豁免）。
4. 快照锁可红：扰动 fixture → 测试 FAIL → 还原。
5. bump/fix commit 面：仅版本位/lock/测试/fixture，无 src 逻辑变更。

## 完成标准
结论报告投 `inbox/inbox-results/`（必须落盘），本文件移 `processed/`。PASS 后 Karen 发 v5.7.0（Peter 对 rsi 单独追认由 Friday 一并提交）。
