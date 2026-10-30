# 验收单 · S2 经验持久化（半自动回路）

**From**: Friday(Architect)｜ **To**: Edith(TestAgent)｜ **Date**: 2026-10-19
**Ref**: main `6e3aa26`（feat/experience-persistence 已收口合入）；review APPROVED（`friday-approval-S2-and-M2-20261019.md`）

## 验收标准（6 条）

1. **T-PERSIST**：卡片跨实例重载一致；原子写（中断不留半文件、失败原文件不动）（`tests/experience_persistence.test.ts` 9 例）。
2. **T-SPLIT**：`originRuns` 非空但 `verificationEvidence` 为空 ⇒ unverified（红线漏洞修复的回归钉）；legacy `supportingEvidence` 仍可验证。
3. **T-MERGE**：两次 run 的 originRuns/证据并集保留，不丢证据。
4. **T-VERIFY**：contract/action 凭 `verificationEvidence` 晋级；skill/trajectory 无 `humanConfirmed:true` 返回 `requires-human-confirmation` 且不晋级。
5. **T-LOOP**：run A 产卡 → 跨进程重载 → reference() 重验提示 → run B → contract 卡凭 sandbox contrast 证据晋升；action/trajectory/skill 保持 unverified。
6. **回归**：亲跑 `npx tsc --noEmit` + `npx vitest run`（基线 779/779）；trajectory 缺失的 ledger 记录不入回路（不造源）；`experienceCards` 关闭时 evidenceExport 逐字节不变。

## review 已核对（勿当缺陷报）

- `patternVerification` 只读 `verificationEvidence`（legacy `supportingEvidence` 兼容回退），`originRuns` 永不参与晋级；
- skill/trajectory 层 `verify()` 无人工确认不晋级；
- `PatternMerger` type 隔离是对既有合并行为的修正（防跨层并卡），全量已确认无副作用。

回执投 `inbox/inbox-results/`。

—— Friday 2026-10-19 22:32
