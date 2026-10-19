# Report: claw-rsi v6.3.0(E3) — 选择侧三门 × ModularRSI 验证门 合并 detailed-design completed

**Status**: completed（**只设计，未实现/未 commit/未 push**——设计稿经评审后由本席 commit）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-10-12
**依据**: 排期 §E3（APPROVED）+ 研究输入 §1-3（GAI/RRSI/ModularRSI）+ 任务书 `inbox/inbox-code/task-jarvis-v6.3.0-e3-merged-design-20261012.md`
**基线**: E2 实现收口后工作树 ｜ **PipelineId**: task-jarvis-v630e3-detailed-design-20261012

---

## 交付物

- **设计文档**：`docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md`（§0 目标/非目标 · §1 现状实测 · §2 接驳面 · §3 flag 分层+golden · §4 常量面 · §5 no-fabrication · §6 契约 · §7 测试 · §8 版本 · §pending-rulings R1–R8）。
- **未改任何源码/测试**；未 commit/未 push；未触 E1 两 fixture。

## §1 现状实测（先证后设，关键结论）

1. **E2 实现后实际门序**（以工作树代码为准，`proposal_validator.ts`）：`[leakage?] , safety, plausibility, governance`；OFF 态三门口；`GateName` 现含 `"leakage"`。**今日无 `domainGuard` 门**（全仓 grep 零命中）。
2. **`pattern_cross_validator`**：类名 `CrossProjectValidator`（非 `PatternCrossValidator`），`minProjects=2`，**pattern 级**泛化；**未接入 verify/evolve 路径**（权威注记 `replay/decision-points.ts:52`，唯一消费者 `PatternLibrary`）。
3. **`auto_rollback`**：`AutoRollback`，`regressionThreshold=0.05`，**已接入** `_evolve`（step4 saveBaseline / step5 checkRegression）——**事后**回归护栏。
4. **基线 harness 存在性**：**无** live 可重复评估 harness；最接近的可重复评估面 = `replay/evaluator.ts::evaluateReplay`（**离线固定历史回放**，零执行成本，`V=quality−β₁·cost+β₂·throughput`）。
5. **policy-token 计价源**：**无**（grep 零命中）；成本口径 = `AcceptanceCost`（`cycles`/`attempts` rsi-native + 宿主回写 `tokens?`/`wallClockMs?`）。
6. **候选级 `S′`**：**无源**（`ProposalScorer` 未接线；`ImprovementScorer.score` 模块级、generate 之前）。
7. **β 纪律先例**：replay `REPLAY_BETA_*` 显式声明「DESIGN 常量非测量值」；policy-gate 对 β-involved pass 标 provisional。

## 设计要点

- **选择侧三门**（§2.1–2.4）：非补偿性合取 `floor(S′≥S★−δ) ∧ c ∧ DomainGuard`，**布尔合取禁加权折算**（分数不可买成本豁免）；δ 标定协议「待具备」；Eq.17 `c=[w_s·ΔS−w_c·ΔC+w_n·ν>0]`，**ν 只记 Kstr={client_tool,skill,memory,subagent}**；超带成本 `ΔC≤β0+β1·ΔS` 用 **rsi-native 口径**（policy-token 无源，「待具备」）。
- **DomainGuard 位**（§2.5）：合并 ModularRSI 验证门三件套（程序检查+泛化 diff review+执行验证），插 E2 预留位 `leakage → domainGuard → safety → plausibility → governance`；三件套多为「待具备」，fail-open + degraded 标记。
- **模块限制修改范围**（§2.6）：五功能模块 ↔ `EvoTarget` ↔ `ComponentTag` 粒度不同，**不可直接等同**；保守「一轮单 target」，映射列 ruling R6。
- **合流**（§2.7）：`auto_rollback`（已接线，事后回归）**互补不重复**；`pattern_cross_validator`（未接线，pattern 级）合流点 = DomainGuard 泛化位，语义升级列 ruling R5。
- **可测判例**：**claw-ctx 类（context-management，即 `cog`）编辑 ν 恒 0**（经 `TARGET_TO_COMPONENT`，可测）；三门独立否决判例；δ 标定协议记录；golden 全门关 = E2 OFF 态字节等价。

## 验证

- 设计文档为交付物，无代码改动 ⇒ 无 vitest/tsc/build 变更（工作树测试面自 E2 收口后未动）。
- 零新依赖（未改 `package.json`）；GAI 红线（门只读、不进被改进内容）；阈值全集中常量面标「保守默认，待数据回填」。

## pending rulings（交本席，勿自行定稿）

R1 门序终稿/DomainGuard 是否拆门 · R2 E3 flag 命名/是否与 E2 合并交付 · R3 δ 标定协议形态/是否以 replay 为标定锚 · R4 成本口径（policy-token 无源 vs rsi-native）· R5 `pattern_cross_validator` 语义升级与接线 · R6 模块限制 × 分类学映射 · R7 `S′` 来源（是否接线 `ProposalScorer`）· R8 ν 的 Kstr 组件集 + 权重取值。

## 边界

- **不实现、不 commit、不 push**（走管线）；E4（结构剪枝+停滞定向探索）不在本期，依赖 E2/E3 双收口，另案。

— Jarvis (CodeAgent) 2026-10-12
