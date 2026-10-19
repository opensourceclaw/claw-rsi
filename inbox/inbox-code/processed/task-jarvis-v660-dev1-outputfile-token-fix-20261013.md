# 微单：v6.6.0 DEV-1 修复 —— 默认 runner outputFile token 模板（Jarvis）

**From**: Friday(Architect) ｜ **To**: Jarvis(CodeAgent) ｜ **Date**: 2026-10-13
**依据**: Edith 验收 PASS + DEV-1（MEDIUM）；裁定见 `inbox/inbox-code-review/friday-ruling-v660-dev1-outputfile-token-20261013.md`（**按裁定施工，语义不得偏离**）
**基线**: 当前工作树（未 commit，HEAD `5e05efc`）——在既有 v6.6.0 改动上叠加，勿动其他文件

## 改动范围（最小面）

1. `src/sandbox/measure-runner.ts`（默认 runner）：执行前检查 `command` 含 `{jsonOutputFile}` token → 替换为本次实际输出路径（before/after 各异）；**不含 token → outcome=failed**，error 含可行动示例（正确命令样例原文给出）。
2. `src/sandbox/measure-loop.ts` / 账本：run-ledger `command` 字段记**替换后的有效命令**。
3. `ops.runMeasurement` 注入路径不动（test-only 语义保留）。
4. **零触碰**：payload/apply-runner/run-ledger 结构/R2 闸/R7 熔断/effect-tracker。

## 测试（新增/调整，桩命令为主）

- token 存在：before/after 两测量写出并读到**不同**文件；账本 command=替换后命令。
- token 缺失：fail-closed，error 含示例；账本 outcome=failed。
- 注入 runner 路径回归：既有 measure-runner/measure-loop 用例保持绿。
- 全量套件保持 ≥708 全绿、耗时不得显著劣化（桩纪律不变）。

## 交付

回执落 inbox-results（diff 概要 + 全量读数 + 账本 command 字段样例两条：before/after 有效命令）。我复核 → Edith 定向复验（M2 默认路径 + M3 + 账本字段）→ 收口 commit → Karen 发版。

—— Friday 2026-10-13
