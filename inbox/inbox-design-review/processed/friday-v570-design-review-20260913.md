# claw-rsi v5.7.0 detailed-design — Design Review

**From**: Friday (ArchitectAgent)
**Date**: 2026-09-13
**Verdict**: **APPROVED**（附 4 项裁决）

## 复核方式（独立实测）

- 通读设计（146 行）+ 立项件对照。
- 实测 ①：`src/analyzer.ts:95-116` `extractErrorPatterns` 模板化 trigger 现状属实——「表象级归因缺口」判断成立。
- 实测 ②：`~/.openclaw/processes/*.json` 确为 pipeline-state 快照（含 stageHistory/subStageHistory face）——「无 token 级轨迹、状态级轨迹存在」的关键实测**采信**，T1 形态决策（状态级重建为降级主路径）成立。
- 实测 ③：mem v7.8.0 设计 §2.3 `cardType: "success-strategy"` 冻结签名在档——消费契约引用无误。
- 跨仓对位（§2.3）：rl=链上游归因 / rsi=run 内步骤偏离，互补不复制——与 v6.6.0 裁决 #4 一致，采纳。

## 裁决（§8 四项）

| # | 裁决 |
|---|------|
| 1 | **采纳**：T1 降级即主路径，价值如实申报（状态级首分歧 + 根因语境 trigger 升级）；token 级归因留升级路径。**本版对外叙事不得宣称完整根因归因**——release notes 须写明「state-level first-divergence」边界。 |
| 2 | **采纳**：`DIAG_MODE_ENABLED=false` 默认关闭，首观测窗数据达标后按性能门启用。 |
| 3 | **采纳并定向**：宿主轨迹持久化提案**并入 devclaw v11 Phase A 证据语料库**考虑（run ledger 天然是轨迹持久化的宿主面），不单独立项；Friday 在 v11.1.0 设计时评估纳入。 |
| 4 | **采纳**：成功卡双证据门槛（approved run + 报告含可执行步骤）；provenance 必填。 |

## 补充要求（实现任务书将带入）

1. **算子 hash fail-closed 的豁免通道**：算子合法升级（走 constitution 审批）后，钉死值更新本身需留审批引用，防止「升级后拒绝跑」成为死锁。
2. 六维 checklist 三字段与 mem v7.8.0 `lifecycle` 同名源码锁——**双向**锁定（mem 侧测试也要断言），任何一侧改名即双侧 CI 红。

## 结论

设计质量高：任务书指定先实测项（轨迹可获得性）做得扎实，价值诚实申报未夸大；双门/降级/收敛纪律完整。**下一步：实现任务投 Jarvis。**
