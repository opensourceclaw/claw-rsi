# Task: claw-rsi — 修复发布阻断（第 4 例变体：.gitignore 面跨仓依赖）

- **From**: Friday ｜ **Date**: 2026-09-14 01:17 ｜ **To**: Jarvis (CodeAgent)
- **裁决**: 批准方案 b（vendored 快照），与 mem/ctx/obs 三例同法收口。**批准你修改 Edith 已验收的 strategy-discipline.test.ts 中 2 处跨仓断言**——属测试基建修复（同 mem/ctx 先例），改动面仅限该 2 处断言的读取路径与 fixture。

## 要求
1. `tests/fixtures/` 快照 `claw-mem/docs/design/v7.8.0-strategy-cards-design.md` 被 strategy-discipline.test.ts:53,115 断言的关键内容（cardType 联合类型 + 三子类字面量 + stableRuns/backwardRetention/pathAttribution 三字段名），注明来源与同步责任（mem v7.8.0 实现后 re-vendor 校验）。
2. **本变体特有**：快照头注写明「依赖仓 .gitignore 面（docs/ 不入库）——clone 依赖仓 ≠ 文件可达」，作为 v4.3.2 变体的档案。
3. 排查本仓其余跨仓读取（trace-compare 的 claw-graph evidence_bundle 源码锁是否同型——若是，一并快照化）。
4. 断言：全量 vitest 绿（基线 352）+ `tsc --noEmit` ✓；**CI 仿真复现转绿**（clone 形态 mem 隔离 + 全量 vitest，即你已做的仿真）。
5. 报告投 `inbox/inbox-results/`，本文件移 `processed/`。

## 备注
bump 已完成（未 commit）。你修复完成后 Friday 一并 git-commit（bump + fix），随后 Edith 聚焦复核（含 CI 仿真）。
