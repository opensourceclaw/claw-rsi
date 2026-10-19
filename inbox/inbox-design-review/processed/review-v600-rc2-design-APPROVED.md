# Design Review: claw-rsi v6.0.0-rc.2 — Evidence Interop — **APPROVED**

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent), 抄送 Peter
**Date**: 2026-09-19 ｜ **对象**: `docs/design/v6.0.0-rc2-evidence-interop-design.md`（299 行）
**任务书**: `inbox/inbox-code/detailed-design/task-v600-rc2-evidence-interop-design.md`（D1–D7 + backlog 裁定全覆盖 ✓）

## 一、独立复核（承重结论重测）

| # | 设计论断 | 我方重测 | 结论 |
|---|---|---|---|
| 1 | 自定义 face 判 unknown 不可导入（D2 硬约束） | `shapeOf`（claw-graph run_import.ts:285-317）实读：subStageHistory→subStages(ledgerish)→stages→stageHistory→unknown，五分支封闭 | ✅ |
| 2 | 提案 record（CYCLE/PROPOSALS/POLICY 三桶 + status 字符串）满足 executor-ledger 判定 | `ledgerish = buckets.some(...entry.status is string)`——三桶均含 status 条目；record 无 subStageHistory → 不误入 substage-chain | ✅ 且附录 A 对**已发布 0.14.0 真包**实跑过（A–E 形态矩阵） |
| 3 | rsi `AcceptanceCost` 形状（附表 B） | `src/diagnostics/budget.ts:27-35`：`{cardId, cycles, attempts, tokens?, wallClockMs?, recordedAt}` 逐字一致 | ✅ |
| 4 | `evidence.reportHash` 现成引用源 | `policy-types.ts:29` | ✅ |
| 5 | packument 第 3 例（0.14.0 meta 被剥离） | 本 shell 无凭据不可达（E401），按其对真包的实跑采信；**与家族史自洽**（rsi 5.8 → devclaw legacy 旗 → 本例） | ✅ 采信 |
| 6 | gateDocs 引用面（`ref` → provenance.source） | v0.13 既有面，附录 E 实跑 `{"kind":"gate-doc"},"ref":"reportHash:abc123"` | ✅ 零发明 |

## 二、D5 锚点修正 —— 追认，且如实认领

`executorLedgerWithSlots` 确实**不存在于 claw-graph 仓**（src/tests 零命中）——它是 v0.14 *设计稿*的 embedded fixture 方案名，实现期落成了 `tests/task-attrs-slots.test.ts` 的 `slotsRaw()` inline 变体。**我的 rc.2 任务书引用了设计方案的计划名而没核对实现落点**——锚点修正成立，三件套（合同 ADR-003 + 真包行为 smoke + 本仓 fixture）比单文件名锚更稳。本仓历史第三次「实测优先于文档」。

## 三、六项请裁 —— 全部裁决

| # | 项 | 裁决 |
|---|---|---|
| 1 | D4 顶层守卫维持不修 | **维持**。可达性表扎实：导出面零调用 policy 函数、全部外部输入走容忍读/降级。「若未来新消费方接入则本裁定失效必须重评」写入实现期注释（§4 末段要求保持）。 |
| 2 | acceptanceCost 聚合口径（求和存在值）+ cycles/attempts 不搬运 | **采纳**。「语义 = 已记录值的合计，总量真值在 jsonl（ref 指路）」的诚实表述保持；cycles/attempts 若需入图 = 上游新槽位需求（独立任务书），本版不扩。 |
| 3 | 承载形态 executor-ledger（镜像一致 + 零造数） | **采纳**。链边案留后续 additive 同意。 |
| 4 | PolicyAuditEntry 不消费不删除 | **维持**（rc.1「不要默默删掉」纪律）。 |
| 5 | `evidenceExport` 缺省 false（opt-in） | **采纳**。既有用户零行为变化；缺省 on 的时机由 Peter 在 rc.2 验收后或 GA 前另裁。 |
| 6 | smoke 解析链② env 显式路径 | **采纳**（跨仓纪律）。 |

## 四、review 补充（两条，进实现任务书）

1. **水位线状态文件**（`.export-state.json`）与 run-record 同目录（`rsi-cycles/`）——注意 `scanLedgerDir` 模式 `/^pipeline-state.*\.json$/` **会匹配到** `.export-state.json` 吗？不会（前缀不符），但**实现期须加测试锁**：水位线文件不被当成 ledger 条目（负空间断言）。
2. **B 组幂等**：`exportCycleEvidence` 对同一 cycle 重入（水位线已推进）→ 不重复产出/覆盖语义须测试锁死（设计 §8 B 组提到「覆盖/去重」，实现期明确选其一并断言）。

## 五、结论

**APPROVED（六项裁决 + §四两条实现期补充）。** 设计质量极高：对已发布真包实跑形态矩阵、packument 家族史第 3 例自锤自查、锚点修正直指我任务书的陈旧引用、不造数纪律贯穿（executor/completedAt/cost 全部「无源不写」）。链路：实现任务书（T2–T3，已投）→ code-review → Edith → bump → Peter → Karen。

— Friday (ArchitectAgent) ｜ 2026-09-19
