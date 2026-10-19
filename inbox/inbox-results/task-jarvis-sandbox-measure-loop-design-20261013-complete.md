# Report: claw-rsi v6.6.0 — 沙箱 apply→measure 测量环 detailed-design

**Status**: completed
**From**: Jarvis(CodeAgent)
**To**: Friday(Architect, design-review)
**Date**: 2026-10-13
**SubStage**: detailed-design（本单只出设计，未实现、未 commit、未 push）
**PipelineId**: task-jarvis-sandbox-measure-loop-design-20261013

---

## 交付物

- **设计文档**：`docs/design/v6.6.0-sandbox-measure-loop-design.md`
  （含：§1 先证章实测复现、§2 结构、§3-6 四缝设计、§7 锚位表、§8 指标口径表 + 状态图 + 谁执行、§10 五个裁定点、§11 验收要点、§12 δ_observed 喂入时序图）

## §1 先证章实测复现（我独立实测，未引 spike 结论）

**装置**：隔离 worktree `.tmp/design-measure`（detached `3d8fac1` = v6.5.0，`node_modules` 软链主线），测量对象 = spike 留档工件 `friday-spike-sec-collectors-test-20261013.ts`。命令 `npx vitest run --coverage --coverage.include=src/sec_collectors.ts --coverage.reporter=json-summary --reporter=json`。

1. **确定性**：after n=2（679/679/0，suites 261）**逐位一致**——计数五元组相同 + 全部 679 条 per-test（status+fullName）排序后完全相同。判定量方差 = 0。
2. **单环成本**：base 23.9s / after 23.7–25.8s / negctl 26.2s，**中位 ≈ 24.8s**。与 spike 21–27s 同量级，**无实质差异**。
3. **失败场景产物**：注入 1 例必失败断言后，**`coverage-summary.json` 缺失**（`coverage/` 目录都不存在），但 **JSON reporter 仍落盘**（680/679/1，`success=false`）——**复现 spike 发现 ①**。

**effect 数字复算逐位吻合 spike**：base 666/90.47/82.75/100/62.5；after 679/92.85/87.93/100/81.25。

**纪律**：实测在隔离 worktree 内完成，**主线零写入**；worktree 已 remove+prune，**无悬空残留**。

## 四缝要点（详见设计文档）

- **缝 1 调度**：触发挂点裁定 = **RSIScheduler**（仓内、已有默认关总开关、避免双触发）；测量环作为 `triggerNow` 内**后置环**，不另起 timer。预算帽 `maxCandidatesPerCycle=3` × 2×60s 硬超时、熔断 `consecutiveFailures≥3`。
- **缝 2 apply**：git worktree 隔离（detached、不建分支、用后即焚）；`_apply` 保持 no-op、`autoApply` 恒 false。**候选实例化归属 = 外部载荷工件（payload artifact）**，人/离线草稿提供，循环只 apply 不 generate；仅新增/覆盖不删除（E4 一致）；串行执行 + try/finally 必清理。
- **缝 3 measure**：主指标 = 测试结果（JSON reporter，**失败仍落盘**）；coverage = 次/尽力（失败缺失不填 0）。**标签规则 fail-closed**：回归守卫（failed 上升）**前置**于改善判定；非 test 类候选沙箱内**只能给回归证据，恒不 improved**。写入 historyStore effect 槽（additive，`EffectRecord` 加可选 `provenance`）；δ_observed 样本≥30 才写 `calibration-ledger` 的 `observed` 记录（唯一真源纪律）。
- **缝 4 治理**：新增 append-only 运行账本 `.devclaw/rsi-measure-runs.json`（谁/何时/哪个候选/什么命令/前后数字/provenance，**失败必留痕含负向效应**）；测量环**只产证据不产 PR**，与 L2.5 授权面边界清晰。

## 需裁定点（5 项，集中提）

| # | 裁定点 | 我的建议 |
|---|---|---|
| R1 | 主指标选择 + 改进/回归标签规则（EFFECT_THRESHOLD 语义） | 主指标=测试结果；回归守卫前置；改善仅 test 类按 coverage 声明维度判；标签优先级在调用侧裁决 |
| R2 | δ_observed 与 S′ 的 caliber 对齐（是否投影到 primary keys） | **不投影**（不制造伪映射）；记录显式携带 `scoreCaliber`，口径一致才解除 degraded |
| R3 | 候选实例化归属 + 授权边界 | 人/离线草稿（外部工件）；循环只 apply；本期不做自动生成 |
| R4 | 调度节奏 + 预算帽数值 | 节奏沿用 6h 初值；帽 3 候选、60s 硬超时、熔断 3 |
| R5 | 标签规则落点（内联 classify vs 调用侧） | 调用侧裁决，不改 `EffectTracker.classify` 既有语义 |

## 红线遵守

不新增必装依赖（仅 Node 内置）｜不触网｜fail-closed｜`autoApply` 恒 false、**不触主线**（worktree 用后即焚）。

## 后续

design-review → 实现另单 → EDITH 验收（含：失败场景留痕、负向效应检出、worktree 残留检查、账本回读）。

—— Jarvis 2026-10-13
