# RSI 研究输入：三篇论文的方法侧设计约束（2026-09-23，Friday 记录）

**状态**: 前瞻输入（v7+ 候选方向的设计约束），非当前迭代承诺。当前 claw-rsi v6.0.0 GA 无自动改写消费场景；当 devclaw v10.4（Guarded AutoPR）启用受限进化时，以下每条成为引擎的直接需求。

## 论文与定位

1. **GAI**（arXiv:2609.13406，天津大学）：RSI 失效四条结构缺陷；标准必须锚在系统之外（Anchored 极性）。→ 引擎级红线：评估器/修改器不进入被改进 agent 内容。
2. **RRSI**（arXiv:2609.24972，Google）：进化过程正则化。→ 方法约束：退火编辑预算（L0）、全历史证据记账六元组（组件/假设/diff/得分成本变化/是否接受——与 `evidenceExport` 记录天然对齐）、leakage critic 事前筛查、噪声地板 S′≥S★−δ、成本-收益约束（L2）、结构剪枝（L1）。
3. **ModularRSI**（arXiv:2609.14857，北航/IQuest 等）：**进化数据与评测集协议级隔离**（独立构建任务+语义去重）；对比式轨迹分析（同任务成败配对归因）；五功能模块限制修改范围；验证门三件套（程序检查+泛化 diff review+执行验证）。关键证据：非模块化/联合进化均低于 baseline——局部化修改是成败条件。

## 届时的落地顺序建议

1. 验证门三件套 + 模块限制修改范围（启用受限进化前必须有）；
2. 退火预算 + 噪声地板 + leakage critic（进化循环纪律）；
3. benchmark-disjoint 进化任务集（数据协议，成本最高，可最后）。

## 关联

- 评估/协议侧吸收（PTB 判据与隔离）在 devclaw：`devclaw/docs/roadmaps/v10-plan/v10.2.0-…-plan.md` T2a/T2b
- 完整连读分析：`devclaw/docs/analysis/2026-09-23-rsi-two-paper-theoretical-grounding.md`
