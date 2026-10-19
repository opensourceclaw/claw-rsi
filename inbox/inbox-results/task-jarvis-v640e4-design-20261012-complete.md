# Report: claw-rsi v6.4.0(E4)— 结构剪枝 + 停滞定向探索 深化 detailed-design completed

**Status**: completed（**只设计，未实现/未 commit/未 push**——设计稿经评审后由本席 commit）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-10-12
**依据**: 排期 §E4（APPROVED）+ 研究输入 §1-4（RRSI 结构剪枝 L1 + 补条 4）+ 任务书 `inbox/inbox-code/task-jarvis-v6.4.0-e4-design-20261012.md`
**基线**: E3 收口 commit **`c544313`**（v6.3.0 发布 bump `26fb9fb`）｜ **PipelineId**: task-jarvis-v640e4-detailed-design-20261012

---

## 交付物

- **设计文档**：`docs/design/v6.4.0-e4-pruning-directed-exploration-design.md`（§0 目标/非目标 · §1 现状实测 · §2 接驳面 · §3 flag 分层+golden · §4 常量面 · §5 no-fabrication · §6 契约 · §7 测试 · §8 E 线收官自查 · §9 版本 · §pending-rulings R1–R7）。
- **未改任何源码/测试**；未 commit/未 push；未触 E1 两 fixture。

## §1 现状实测（先证后设，关键结论）

1. **剪枝/删除面**：全仓**无剪枝窗实现**、**无 `Herostratus` 命名**（grep 零命中）；删除类动作 `disable`/`remove` **已存在于 `EvoAction` 类型面**，但**无任何自动删除执行路径**（`_evolve` 只做 baseline/regression；`_apply` 是 v0.1 no-op）⇒ 「报 proposer 非自动删除」**今日天然满足**。
2. **⚠️ 关键张力（E2 leakage 门 × 删除动作）**：E2 `LEAKAGE_LAZY_ACTIONS = ["disable","remove"]`（`proposal_validator.ts:32`）会拒**任意 target** 的删除类候选 ⇒ E4 若以 `action:"remove"` 表达剪枝建议**与 E2 leakage 门直接冲突**（列 ruling R4，§2.5 给三路线）。
3. **`audit_lineage`**：候选级（proposalId 键控）、内存 Map、**无组件级聚合、无持久化** ⇒ 「持续无证据组件」判定**不能**从此直接得到。
4. **`HistoryStore` 查询面**：`query({targetModule, effect, fromTime, toTime, ...})` + `EffectRecord.effect`（improved/regressed/neutral）+ `delta` ⇒ **可支撑**窗内「无正增益」聚合——**此判定有源**（非「待具备」）；组件级聚合缺口列 R6。
5. **E2 停滞检测复用边界**：`isStagnant` + `selectModules` 预留（选择面保护、不合成候选）已交付；E4 **复用** `GenerateContext` 输入面（`recentProgress`/`exploredTargets`），**不重造停滞检测**；E4 新增 = **剪枝↔探索联动**（反向探索优先级 + 探索/剪枝时序）。
6. **golden 基线**：E3 OFF 态 `gates[]` 恰三门；E4 全关须逐字等于 v6.3.0 E3 OFF。

## 设计要点

- **结构剪枝**（§2.1）：`pruneCandidate(c) ⟺ 窗内 c 无正增益`；**数据不足 ⇒ 不剪**；**只报 proposer，不自动删除**；窗长/样本/ε 进常量面。
- **审计链**（§2.2）：证据 = HistoryStore effect 记录；剪枝建议挂 `audit_lineage` / `EvolveReport` additive 键（沿 E2 `rejections` 先例）；无证据 ⇒ 不产建议；GAI 只读。
- **停滞定向探索深化**（§2.3）：E2 预留之上加**剪枝↔探索联动**（被剪枝组件反向探索优先级 + 「探索先行、剪枝后置」时序）；**可配置可关闭**。
- **合流**（§2.5）：`auto_rollback` 互补不重（不动其接线）；**E2 leakage 门冲突必裁**（R4 三路线：独立通道 / 新动作+收窄 / 证据豁免）；**不新增门**。
- **E 线收官自查**（§8）：四期逐条对照全局纪律（独立可回退 / 常量面 / GAI / golden / 零新依赖），E4 收官闭环。

## 验证

- 设计文档为交付物，无代码改动 ⇒ 无 vitest/tsc/build 变更（工作树源码面自 E3 收口后未动；`git status` 仅新增设计稿）。
- 零新依赖（未改 `package.json`）；GAI 红线（建议者只读、不自动删除）；阈值全集中常量面标「保守默认，待数据回填」。

## pending rulings（交本席，勿自行定稿）

R1 剪枝窗阈值/「无正增益」口径 · R2 审计链粒度 · R3 探索预算 vs 剪枝窗时序 · R4 删除建议消费方 × E2 leakage 门冲突（三路线择一）· R5 flag 命名/合并 · R6 剪枝/探索组件粒度 × 分类学映射 · R7 「持续无证据」窗口聚合形态。

## 边界

- **不实现、不 commit、不 push**（走管线）；实现派工待 v6.3.0 发布面收口。E4 为 E 线收官期，落地后 E 线（E1-E4）闭环。

— Jarvis (CodeAgent) 2026-10-12
