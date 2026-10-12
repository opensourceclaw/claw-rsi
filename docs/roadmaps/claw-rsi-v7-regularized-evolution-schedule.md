# claw-rsi v7 候选排期 — Regularized Evolution（受限进化的引擎侧分期）

**From**: Friday（Architect）｜ **Date**: 2026-10-09 ｜ **状态**: ✅ **APPROVED**（Peter 2026-10-09 10:28，含排期约束）

> **版本重编号备案（2026-10-12，Peter 裁定）**：整轮 Regularized Evolution 留在 **6.x**——v6.0.0 GA 刚发布、整体架构无大变更、四期均为算法能力增量（flag 分层缺省关，关闭态字节等价，semver MINOR 位），major 号 **v7.0.0 保留给未来真正的架构变更**。期号 → 版本号映射：**E1 → v6.1.0｜E2 → v6.2.0｜E3 → v6.3.0｜E4 → v6.4.0**（新功能进 MINOR 位；patch 位留给真修复；版本号=期号，自证溯源）。若 E2+E3 因共用 DomainGuard 一次接线而合并交付，则合并占 **v6.2.0**，E4 顺延 v6.3.0。本文档标题与文件名之 "v7" 为历史命名，不改不换引用；既有 "v7" 回执（E1 设计/实现/复核/验收，2026-10-12）作为历史记录原样保留，发布 notes 注映射即可。E1 收口 commit `12bbea0`，发布时版本 bump **6.1.0**（Karen 面）。后续任务书/回执/发布一律按新号。
**输入**: `rsi-research-input-2026-09-three-papers.md`（含 2026-10-09 RRSI 复读补条）
**启动门（双重，缺一不开工）**: ① devclaw v10.3.0 与 claw-ctx v6.13.0 当前迭代**均收口**（Peter 10-09 排期约束）；② devclaw v10.4 Guarded AutoPR 启用受限进化（既有硬前置）。在此之前 claw-rsi v6.x 维持 GA 稳定，本排期不启动实现。

## 定位一句话

把研究输入里的九篇约束中**与 RRSI 正则化直接对应的引擎侧条目**转为分期排期；每期有独立验收判据与回退面。ModularRSI/SIFT/RSIAgent 等其余约束待各自复读补条后并入本框架（不混入本期）。

## 分期

### E1 — 证据六元组 + 组件分类学（无行为风险，先行）

- **内容**: `cycle-evidence` 的 CycleRecord 扩展为进化候选级记录：`{component, hypothesis, diffRef, scoreDelta, costDelta, accepted}` + 组件 tag 集采用 RRSI 分类学（client_tool/skill/memory/subagent/prompt/control-flow/config/output-plumbing/context-management）。
- **挂靠**: `src/interop/cycle-evidence.ts`（现有 evidenceExport 开关默认关，扩展不破字节纪律）+ `src/evolution/types.ts`。
- **验收**: 关闭态 CycleRecord 字节不变；开启态六元组字段齐全且**负证据（被拒候选）保留**；无编造字段（沿用 no-fabrication 纪律）。
- **风险**: 低——纯记录面，不改决策。

### E2 — 退火编辑预算 + Leakage Critic（提案侧纪律）

- **内容**: proposal_generator 加每轮编辑预算 `b_t`（余弦退火 b_max→b_min）；proposal_validator 加 **事前** leakage critic（评估前拒基准特有内容/惰性机关，结构性拒收理由入账）。
- **挂靠**: `src/evolution/proposal_generator.ts` / `proposal_validator.ts`。
- **验收**: 预算曲线单调不增且末期 ≤ b_min；critic 拒收发生在评分**前**（用例：漏题候选不得产生任何 evolve 分数记录）；停滞检测（近 w 轮进展 ≤ δ）触发未探索组件预留预算（RRSI 补条 4）。
- **依赖**: E1（拒收理由要落六元组）。

### E3 — 噪声地板 + within-band 塑形分 + 成本约束（选择侧三门）

- **内容**: 选择侧实现非补偿性合取 `floor(S′≥S★−δ) ∧ c ∧ DomainGuard`：δ 由进化前重复评估基线 harness 经验标定；within-band 候选走 Eq.17 塑形分（`w_s·ΔS − w_c·ΔC + w_n·ν`，ν 只记结构组件）；超带候选走 `ΔC ≤ β0 + β1·ΔS`（policy-token 计价）。
- **挂靠**: 选择/验收环节（与 `pattern_cross_validator`、`auto_rollback` 既有护栏合流，不重复造门）。
- **验收**: 三门独立否决（分数不可买成本豁免的判例必测）；δ 标定协议有记录；claw-ctx 类编辑的 ν 恒 0 判例必测。
- **依赖**: E1（δ 标定与塑形分都需要历史证据）；**注意**: 与 ModularRSI 验证门三件套（研究输入落地顺序第 1 位）合并设计——两套门共用 DomainGuard 位，一次接线。
- **风险**: 中——改决策面；须 golden：三门关闭时选择行为与 v6.x 字节等价。

### E4 — 结构剪枝 + 停滞定向探索（L1 + 探索多样性）

- **内容**: 剪枝窗内无正增益的组件成为删除目标（报 proposer）；停滞期预留小部分预算定向打未动过的结构组件。
- **验收**: 剪枝只删「持续无证据」组件且有审计链（audit_lineage 挂靠）；探索预留可配置可关闭。
- **依赖**: E2/E3；排最后（删除类操作放最高门槛之后）。

## 全局纪律

- 每期独立可回退（feature flag 分层，沿 evidenceExport 先例）；
- 阈值（b_min/b_max/w/δ/β0/β1/窗长）全部集中常量面、显式标注「保守默认，待数据回填」（汇报纪律，与 devclaw/claw-ctx 同规）；
- 评估器/修改器不进被改进内容（GAI 红线，全程有效）；
- 各期 Edith 验收 + 回执照走，验收判据写入对应任务书。

## 明确不进 claw-rsi 的（应用层候选）

- δ 噪声带用于 **Edith 验收程序化**（flaky 判定）——这是 devclaw 验收流程的事，见 devclaw `inbox/inbox-plan/proposal-v10.4x-rrsi-absorption-candidates-20261009.md`；
- devclaw 轨迹 ledger 的 schema=2 富化候选（六元组启发）——归 devclaw v10.4.x，且只在风险定级消费方出现时动 schema（设计 §2.6 纪律）。

—— Friday 2026-10-09
