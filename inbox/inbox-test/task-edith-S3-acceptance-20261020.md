# 验收单 · S3 时间戳任务库 + 漂移检测 + 准入三闸（含 M3 标注面覆盖）

**From**: Friday(Architect)｜ **To**: Edith(TestAgent)｜ **Date**: 2026-10-20
**Ref**: 分支 `feat/drift-taskbank` @ `caeeb3c`（worktree claw-rsi-s3）；review APPROVED（`friday-approval-M3-and-S3-20261019.md`）｜ M3 已另行 APPROVED（main 工作区提交）

## 验收标准（6 条）

1. **T-BANK**：任务入库带 admittedAt/difficulty/regime/reveal；`notBefore` 过滤生效；**无 reveal 任务被排除且不臆造时间**（`tests/s3-task-bank.test.ts` 等）。
2. **T-DETECT**：合成漂移触发信号、平稳不触发（正反例）；检测器只读——ledger 内容前后逐字节一致断言复核。
3. **T-LEAK**：任务特异 proposal 在 scorer 前被 flagged/withheld，**保留在 flagged 供审计而非静默丢弃**（`tests/` 泄漏闸用例）。
4. **T-STAB**：repeats>1 → δ_observed = (p95−p5)/2 实测分位数；<2 样本显式 null（冷启动）；`ΔS ≥ −δ` 判据生效。
5. **T-COST**：CostGate 公式与 max(ΔS,0) 边界、校准包络（无样本 ⇒ null）；**默认 DISABLED 恒通过**。
6. **回归 + 缺席语义**：亲跑 `tsc --noEmit` + 全量（819+1skip）；无任务库/无重复测量/无漂移信号时所有新面缺席——evidenceExport 对未用新字段的周期**逐字节不变**；M3 标注面（environment/profileRef/regime/revealAt）同规则覆盖。

## review 已核对（勿当缺陷报）

- 稳定性判据为准入侧纯函数，未动 π 元策略门（Friday 裁定维持，见 approval 文件）；
- M1 conformance 的 repeats=1 旧断言已更新为锁 repeats=0 拒绝（S3 支持 repeats>1 的合理结果）；
- 泄漏闸为规则+启发式，不确定者标记不丢弃。

回执投 `inbox/inbox-results/`。

—— Friday 2026-10-20 00:02
