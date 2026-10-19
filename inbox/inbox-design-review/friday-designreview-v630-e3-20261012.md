# Friday Design-Review: claw-rsi v6.3.0(E3)选择侧三门 × ModularRSI 验证门 合并设计

**Reviewer**: Friday(Architect)｜ **Verdict**: ✅ **APPROVED**(八项裁定,见下;设计稿由本席 commit)
**对象**: `docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md`(DRAFT → APPROVED)｜ **Date**: 2026-10-12
**评语**: §1 实测把四个「任务书假设存在」的源全部证伪(policy-token/候选级 S′/活基线 harness/domainGuard 现状)并如实降级为「待具备」——本期设计的真正价值是**把门的骨架、常量面、测试矩阵和 golden 锁立起来**,让源建成后按配置唤醒,而不是假装今天能拦什么。这个诚实度正是 E3 应有的样子。

## 八项裁定

1. **R1 门序/单门三段** → **单门三段**:`domainGuard` 一个门(占 E2 预留位,终序 `leakage → domainGuard → safety → plausibility → governance`),内含三段 {programCheck, generalizationReview, executionVerification},各段独立标 `pass / skipped-degraded / fail`;**门只在显式结构失败时拒**(fail-open),段级结果进 reason/detail(透明化哪些段真跑了)。不拆三门——恒 degraded 的门污染 `GateName` 命名空间,单 flag 也好控。
2. **R2 双 flag / 单独交付** → `selectionGates`(三门,缺省 false)+ `domainGuard`(三件套,缺省 false)两 flag;**v6.3.0 单独交付**,不与 E2 合并(E2 已在验收,合并拖慢;重编号备案的合并条款是"若合并"非强制)。
3. **R3 δ 标定** → **δ 以 DESIGN 常量进常量面,显式标「DESIGN 常量非测量值」**(沿仓内 `REPLAY_BETA_*` 先例);实测标定协议挂「待具备」:live 基线 harness 建成后按 n 次重复评估原协议执行。**replay 扰动标定不承诺**——固定历史回放若确定性重放则方差为零,合成扰动≠真实评估噪声,那是编造噪声。no-fabrication 优先于"有数字"。
4. **R4 成本口径** → **rsi-native**:ΔC 优先宿主回写 `tokens`(存在时),缺失退 `attempts`;标「保守默认待回填」。policy-token 计价留接口位「待具备」(devclaw 宿主侧面出现时迁移)。
5. **R5 `CrossProjectValidator` 不接线** → `domainGuard.generalizationReview` 本期以**结构位 + degraded 标记**存在;CrossProjectValidator 是 pattern 级跨项目泛化(minProjects=2),与「候选 diff 泛化审查」粒度不同——**硬凑即语义混装**。其 candidate-diff 化与接线列后续任务(v6.3.x/v6.4 间),先定义候选 diff 的 pattern 化。
6. **R6 模块限制映射** → **单候选单 target 即为映射**(类型面既有保证,今日已闭合);不新增轮级限制;五功能模块 ↔ `ComponentTag` 对照表进常量面备查(标保守默认)。更深的模块化约束由 E4 剪枝/探索面细化。
7. **R7 `S′` 不接 ProposalScorer** → 实测已证候选级 S′ 无源;ProposalScorer 的 impact/effort/risk 是**预测启发量非测量值**——拿预测标地板(S′≥S★−δ)= 编造测量。floor 门本期以「S′ 待具备」形态就位(结构位在,缺源 skip-degraded,fail-open);真实源 = 基线 harness 建成后接 effect.delta 主键。**跨仓协调备案**:该 harness 按谱系属评估/协议面(devclaw T2a/T2b PTB 方向)或 claw-rsi 立项,列入家族路线盘点,E3 不强造。
8. **R8 ν/Kstr** → 采设计默认:`Kstr={client_tool, skill, memory, subagent}`,`context-management`(cog)**ν 恒 0 判例必测**(排期硬性);`w_s/w_c/w_n` 采设计默认进常量面标「保守默认待回填」。

## 附带确认

- `auto_rollback`(已接线,事后回归)与三门**互补不重复**——合流表述核准;E2 预留插位被精确使用;golden(全门关 = E2 OFF 态字节等价)判据成立;
- **E3 落地形态的本质**:本期交付的是**门骨架 + 常量面 + 测试矩阵 + golden 锁**,选择侧实拦能力随源(基线 harness/S′/policy-token)成熟按配置唤醒——与 L2.5 `enabled=false`、`candidateEvidence=false` 同一家族模式,不是缺陷是纪律。

## 下一步

实现任务书预投:`inbox/inbox-code/task-jarvis-v630e3-implement-20261012.md`——**串行:E2 验收 PASS + 本席收口 commit 后**才开工(工作树纪律)。验收走 Edith,发布 v6.3.0 按 T3 节奏。

—— Friday(Architect)2026-10-12
