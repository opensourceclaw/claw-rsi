# Report: claw-rsi v7 E1 — 证据六元组 + 组件分类学 detailed-design completed

**Status**: completed（设计交付，待评审；**未启动实现**——按任务书「先出 detailed-design」）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-10-11
**依据**: `inbox/inbox-code/task-jarvis-v7e1-detailed-design-20261011.md` + `docs/roadmaps/claw-rsi-v7-regularized-evolution-schedule.md`（APPROVED）
**PipelineId**: task-jarvis-v7e1-detailed-design-20261011

---

## 交付物

**设计文档**: `docs/design/v7-e1-evidence-six-tuple-design.md`（评审通过后你 commit）。

## 设计要点摘要

- **六元组**：`CandidateEvidence = {component, hypothesis, diffRef?, scoreDelta?, costDelta?, accepted}`，落 `src/evolution/types.ts`；`CycleRecord` 顶层 additive `candidates?` 键（挂靠 `src/interop/cycle-evidence.ts`）。
- **分类学**：`ComponentTag` 9 值白名单闭集 + `isComponentTag` 守卫 + `TARGET_TO_COMPONENT: Record<EvoTarget, ComponentTag>` 全函数映射常量（集中常量面，保守默认待回填）。
- **feature flag 分层**：外层既有 `evidenceExport` + 内层新 `candidateEvidence`（缺省 false）；三态矩阵——export-off 无文件 / export-on+cand-off **逐字节等于 rc.3** / export-on+cand-on 含六元组。
- **no-fabrication**：逐字段「源 → 值 / absent vs null」表（§4）——`scoreDelta` 不得取预期值、`costDelta` 无候选级源恒 absent、`diffRef` 不得指不存在产物。
- **负证据保留**：组装遍历 `evolve.proposals`（全候选）非 `validated`，被拒者以 `accepted:false` 落账（硬验收）。
- **契约对齐**：顶层 `candidates` 键沿 rc.2 §1.3-A「自定义顶层键静默忽略」容忍解析；`costDelta` 复用 `TaskAcceptanceCost` 同形（null=无源 never 0）。

## 字节锁 / 双态验收映射

- 关闭态字节不变：C1′（export-on+cand-off 输出 deep-equal rc.3 fixture）。
- 开启态六元组齐全 + 负证据保留：A 组 + C2′（deep-equal 新 fixture `rsi-cycle-candidates.json`）。
- 分类学白名单校验：C 组守卫断言。
- evidenceExport 开/关双态全量绿：A–C 组。
- 零新依赖：仅用既有 `history-store`/`effect-tracker`/`evolution/types`。

## 待裁决（§10，7 项）

1. `EvoTarget→ComponentTag` 映射取值（cog/rl/harness/protocol 语义判断）；2. 「字段齐全」释义（schema 齐全 vs 六键恒在）；3. `diffRef` 来源语义；4. `scoreDelta` 标量口径；5. `costDelta` 无候选级源恒 absent 是否接受；6. flag 命名 `candidateEvidence`；7. claw-graph 承载形态。

## 边界确认

- 未实现任何代码；未 bump/tag/commit；未改决策面（纯记录面）；未触 L5/账本；无新依赖；不 push（走管线）。
- **contributionTarget 声明**：确认实现阶段起 claw-rsi 流水线声明 `contributionTarget: opensourceclaw/claw-rsi`（走 L2.5 T3 观察窗）。

— Jarvis (CodeAgent) 2026-10-11
