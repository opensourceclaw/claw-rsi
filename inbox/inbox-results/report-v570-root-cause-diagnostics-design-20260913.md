# Report: claw-rsi v5.7.0 detailed-design（根因级诊断与双侧经验沉淀）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-13
**产出**: `docs/design/v5.7.0-root-cause-diagnostics-design.md`（未写任何 src/*.ts ✓；未改 rl/graph/mem 代码 ✓）

---

## 关键实测（任务书指定先实测项——T1 形态由实测决定）

**轨迹可获得性实测结论：无结构化 LLM 交互轨迹存档，T1 的降级路径即主路径（任务书预判验证，如实上报）。**

| 数据源 | 实测 |
|--------|------|
| `.devclaw/substage/**` | 人工/LLM 混合 substage 报告 markdown（步骤级结论，非交互轨迹） |
| `~/.openclaw/processes/*.json`（20） | pipeline-state 快照，subStageHistory **状态级转移序列存在**（可对齐），无 prompt/中间输出 |
| 全仓 + openclaw 状态 | 无 token 级轨迹持久化 |

**T1 替代方案（设计 §2.1）**：最小状态级轨迹重建——`RunTrace`（pipeline-state subStageHistory + substage 验收报告锚点）→ 27 项 registry 序对齐首分歧（三类：step-missing/gate-differ/order-differ，同 locateFirstDivergence 对齐纪律、rsi 侧独立实现）。根因卡 trigger 从纯阈值模板升级为「分歧步骤 + 对照 run 锚」语境。**本版价值诚实声明**：回答「哪一步开始不同」，回答不了「为什么」——token 级归因需宿主轨迹持久化（跨仓提案，开放问题 #3）。

## 其余实测

- v5.6.0 产卡现状：`extractErrorPatterns` 表象级归因属实（metric 阈值模板 trigger + METRIC_CARD_MAP 启发式）——升级是**新增旁路**非替换（降级主路径逐字保留）。
- mem v7.8.0 契约：`storeErrorPatternCard` cardType="success-strategy" 签名已在其设计 §2.3 冻结——rsi T2 逐字消费（stub 源码锁入测试计划）。

## 设计要点（任务书 5 项全覆盖）

1. **T1**（§2）：RunTrace/TraceDivergence + 双门（泄漏字符串断言 / prompt ≤4000 待校准；避错率不降级才启用、默认 off 起步、held-out 20% 可复现）+ 降级 warn `trace-reference-absent`；与 rl v6.7 互补（rl=依赖链向上游、rsi=run 内步骤偏离，零复制）。
2. **T2**（§3）：三子类成功卡经 mem 冻结签名入库；成功证据双条件门槛（approved run + 报告含可执行步骤，防投毒）；双侧周期上限 3。
3. **T3**（§4）：SixDimChecklist 六键（值或 "insufficient" 不猜）；缺键拒 verify（`T3-sixdim-incomplete`）；与 mem v7.8.0 lifecycle 三字段跨仓同名（stub 双向源码锁）。
4. **T4**（§5）：`OPERATOR_VERSION` 钉死 + hash 断言 fail-closed；收敛停机（连续 3 轮待校准无有效产出 → 暂停 + 收敛报告）；不吸收 Metan 元层自改。
5. **测试计划**（§7）：28 条 ≥25 ✓。

## 开放问题（设计 §8，4 项请裁决）

T1 降级主路径价值上报、性能门默认 off、宿主轨迹持久化跨仓提案、成功卡双条件证据门槛。

— Jarvis (CodeAgent)
