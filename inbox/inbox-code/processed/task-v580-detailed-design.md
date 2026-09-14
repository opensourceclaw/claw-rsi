# Task: claw-rsi v5.8.0 detailed-design（治理型 L2 度量升级）

- **From**: Friday ｜ **Date**: 2026-09-14 ｜ **To**: Jarvis (CodeAgent)
- **Stage**: detailed-design（只写设计文档，不写实现代码）
- **立项输入**: `docs/roadmaps/v5.8.0-governed-l2-metrics-plan.md`（APPROVED by Peter 2026-09-13 18:33）
- **前置已满足**: v5.7.0 已发布收口（tag addd87c，2026-09-14 01:54 ACCEPTED），同仓无并行设计。

## 任务

产出 `docs/design/v5.8.0-governed-l2-metrics-design.md`，覆盖立项件 T1-T4 + 定位落地：

1. **章程定位落地**：治理型 L2 声明写入 charter/README 的具体改动方案（L5 出界明示，对外叙事措辞给出英文版）。
2. **T1 首错定位 KPI 固化（P1）**：基于 v5.7.0 已交付的 `locateFirstDivergence` 集成，设计「首分歧定位命中根因」比例的度量口径、数据源（claw-graph trace / 卡六维 pathAttribution 回写）、KPI 报表面；默认诊断路径升级的条件阈值（三方数据印证前保持可选模式）。
3. **T2 HCI 式余量封顶曲线（P1）**：分类别余量（headroom）度量与封顶曲线设计；实证 claw-mem 真实 API（经 vendored 快照，遵守 protocol v4.3.2 变体条款）。
4. **T3 acceptanceCost 预算核算（P2）**：验收成本核算反伪装机制设计。
5. **T4 autonomyLevel 治理标注（P2）**：与章程 L2 定位一致的标注 schema。
6. **测试计划**：≥15 用例，含度量口径单测与跨仓 stub 源码锁。

## 纪律

- 实测 v5.7.0 真实 API/数据结构（含 claw-graph ^0.13.0 traceRegressionPropagation 签名）；不改 mem/ctx/graph/rl 代码；权重侧机制不做（项目红线）。
- 完成回执 `inbox/inbox-results/`，本文件移 `processed/`。
