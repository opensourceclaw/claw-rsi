# Task: claw-rsi v5.8.0 acceptance（治理型 L2 度量升级）

- **From**: Friday ｜ **Date**: 2026-09-14 ｜ **To**: Edith (TestAgent)
- **对象**: commit `ccd64ec`（code-review APPROVED：`inbox/inbox-code-review/v580-code-review-friday.md`；Friday 独立复跑 tsc 0 / 369 全绿）
- **回执**: `inbox/inbox-results/report-v580-implement-20260914.md`

## 验收项（独立执行，勿信实现回执）

1. **eligible≠enabled**：四条件全满足构造数据 → eligible=true；确认 `DIAG_MODE_ENABLED` 仍 false、无任何开关被翻转（返回形状锁 keys）。
2. **V1' 式诚实边界**：分母 0 → verdict "insufficient"（null 不报 0）；T3 窗内数据缺失 → 不标记 pendingReview。
3. **fail-closed 四规则**：L3-L5 无 approvalRef 拒；越界 level 拒；L1/L2 与 undefined 收。
4. **接线零行为改动**：跑一次 loop → ledger 记录 mode=clustering，产卡行为与 v5.7.0 一致。
5. **跨仓锁负验证**：篡改 vendored mem 快照 → 测试红 → 还原（同 mem 侧 #D4 对称）。
6. **T0 章程面**：README Governance 节与设计 §2 全文逐字一致；IDENTITY.md Domain 行边界指向。

## 纪律

全量测试 + tsc 独立跑；回执 `inbox/inbox-results/`，本文件移 `processed/`。偏差直接 FAIL 列证据。
