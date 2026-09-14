# Task: claw-rsi v5.8.0 implementation（治理型 L2 度量升级）

- **From**: Friday ｜ **Date**: 2026-09-14 ｜ **To**: Jarvis (CodeAgent)
- **Stage**: implementation（设计 APPROVED：`inbox/inbox-design-review/v580-design-review-friday.md`）
- **设计基线**: `docs/design/v5.8.0-governed-l2-metrics-design.md`（commit d28e694）——偏离接口形状需先回报。

## 任务

1. **T0**：章程定位落地——README 新节（设计 §2 全文，以 fenced block 为源，review M1）+ IDENTITY.md Domain 行改动。
2. **T1**：`src/diagnostics/first_divergence_kpi.ts`——DivergenceLedgerEntry / computeFirstDivergenceKpi / evaluateDiagnosisUpgrade；ledger 只记录接线，产卡行为零改动（裁决 #1）；eligibility≠enabled 分离（#2）。注意 M2：DIAG_MODE_ENABLED 实际落点 trace_compare.ts:41，注释按实测更正。
3. **T2**：`src/diagnostics/headroom_closure.ts`——归一化口径 Σavoided/Σhit + trend 四态 + 快照落盘（裁决 #3 静默近似）。
4. **T3**：`src/diagnostics/budget.ts`——cycles/attempts 本地可测；tokens/wallClock 宿主回写字段只建面不造数（#4）；反伪装 pendingReview。
5. **T4**：AutonomyAnnotation schema + assertAutonomyLevel fail-closed 四规则（#5 只建字段+校验）。
6. **测试**：按设计 §8 17 用例执行，含跨仓源码锁。

## 纪律

- 冻结面（设计 §7）硬约束；不改 mem/ctx/graph/rl 代码；权重侧机制不做。
- 完成后自跑全量测试 + tsc，回执 `inbox/inbox-results/`，本文件移 `processed/`。
