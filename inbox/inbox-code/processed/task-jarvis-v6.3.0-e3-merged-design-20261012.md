# Task: claw-rsi v6.3.0(E3)— 选择侧三门 × ModularRSI 验证门 合并 detailed-design

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent,claw-rsi 线)｜ **Date**: 2026-10-12
**版本**: **v6.3.0**(若最终与 E2 合并交付则共占 v6.2.0,届时发布 notes 注明——重编号备案既定规则)
**依据**: 排期 §E3(APPROVED)+ 研究输入 `docs/roadmaps/rsi-research-input-2026-09-three-papers.md` §1-3(GAI/RRSI/ModularRSI)+ 落地顺序第 1 位
**基线**: **E2 实现收口后的 main**(串行:Jarvis 先完成 E2 实现,本设计其后启动;Edith 对 E2 的验收与本设计**可并行**,不同 face)
**PipelineId**: task-jarvis-v630e3-detailed-design-20261012
**性质**: **先出 merged detailed-design,APPROVED 后实现**;**可与 E2 验收并行设计,不可并行实现**

## 为什么合并设计(排期原文)

「与 ModularRSI 验证门三件套(研究输入落地顺序第 1 位)合并设计——两套门共用 DomainGuard 位,一次接线。」研究输入落地顺序第 1 位 = 「验证门三件套 + 模块限制修改范围(**启用受限进化前必须有**)」。两套门分开接线 = 同一位置动两次,违背一次接线纪律。

## 设计范围

### A. E3 选择侧三门(排期 §E3 逐项)

1. **非补偿性合取**:`floor(S′≥S★−δ) ∧ c ∧ DomainGuard`——三门独立否决,**分数不可买成本豁免**(判据必测);
2. **δ 标定协议**:进化前重复评估基线 harness 经验标定,标定协议有记录(先证后设:实测本仓**是否已有**可重复评估的基线 harness 及其运行面,无源则标定协议设计为「待具备」,不得编造标定值);
3. **within-band 塑形分**:Eq.17 `w_s·ΔS − w_c·ΔC + w_n·ν`,`ν` 只记结构组件(E1 分类学已就位,`ν` 的组件集进常量面标保守默认);
4. **超带成本约束**:`ΔC ≤ β0 + β1·ΔS`(policy-token 计价——先证后设:实测 policy-token 计价的现有源);
5. **挂靠合流**:与 `pattern_cross_validator` / `auto_rollback` 既有护栏合流,**不重复造门**。

### B. ModularRSI 合并条目(落地顺序第 1 位)

6. **验证门三件套**:程序检查 + 泛化 diff review + 执行验证——与 A 的 DomainGuard 位**共用一次接线**(E2 已预留插位:`leakage → domainGuard → safety → plausibility → governance`,见 E2 设计 §6.2);
7. **模块限制修改范围**(五功能模块):修改范围限制的引擎侧落法(与 `EvoTarget`/`ComponentTag` 分类学的关系须显式表述,列 pending ruling)。

## 设计纪律(沿 E1/E2 先例)

- **no-fabrication 先证后设**:§1 现状实测章必备——`pattern_cross_validator`/`auto_rollback` 现有语义与接线点、基线 harness 存在性、policy-token 计价源、E2 实现后的实际门序(以实现后代码为准,不以设计文本为准);
- **golden 硬约束**:三门全关时选择行为与 v6.x **字节等价**;双 flag/多 flag 分层缺省关,各能力独立可回退;
- **GAI 红线**:门与验证器只读候选/轨迹,不进被改进内容;
- 零新依赖;阈值(`S★/δ/w_s/w_c/w_n/β0/β1`)全集中常量面标「保守默认,待数据回填」;
- **pending rulings 交本席裁定**(预期至少:门次序终稿、ν 组件集、常量取值、与 E2 leakage 门的关系表述、标定协议形态、模块限制的分类学映射)。

## 交付与边界

- 设计文档:`docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md`;
- **不实现、不 commit、不 push**;设计稿经评审后由本席 commit;
- E4(结构剪枝+停滞定向探索)不在本期,另案(依赖 E2/E3 双收口)。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-12
