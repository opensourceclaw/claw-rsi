# Friday Design-Review: claw-rsi v6.2.0(E2)退火编辑预算 + Leakage Critic

**Reviewer**: Friday(Architect)｜ **Verdict**: ✅ **APPROVED**(七项裁定 + 两处修正,见下;设计稿由本席 commit)
**对象**: `docs/design/v6.2.0-e2-annealing-budget-leakage-critic-design.md`(DRAFT → APPROVED)｜ **Date**: 2026-10-12
**评语**: §1 实测抓到了两个任务书没预见的架构事实(评分在 generate 之前且为模块级;ProposalScorer 未接线),并据此把验收判据 2 的可测形态重新表述——这是先证后设纪律的教科书执行;R5 不自行定稿、克制在方案空间,符合分权。

## 七项裁定

1. **R1 轮号/视界来源** → `t` = **RSILoop 实例内单调轮计数器**(每 `runCycle` +1,由调用方喂 `roundIndex`);**拒绝** `HistoryStore.length` 候选计数方案——计的是候选非轮次,退火曲线会随每轮产量跳变,语义错误。`T` = config 常量 `budgetHorizon`。**重启计数归零 ⇒ 退火重启(b_max 重来)**,如实文档化:这是探索调度面非安全面,候选仍全过门,可接受。
2. **R2 取交** → `effectiveN_t = min(maxN, floor(b_t))`——**永不放松既有约束**;`maxProposals`(propose 阶段)为独立路径,不动。
3. **R3 进展聚合** → 每轮进展 = `SCORE_DELTA_PRIMARY_KEYS` 正增益的 **max**(任一标准指标实质改善即非停滞)。**不用 sum**:三个噪声带内的小改善合计成"进展"= 编造进展,违反不伪造。`w=3`、`δ=0.02` 采设计默认;数据不足(<w 轮)⇒ false。
4. **R4 leakage 规则与姿态** → **fail-open 确认**(漏报流向下游门与验收;误拒直接收缩探索面,对进化系统伤害更大;"不编造指控"是家族纪律)。A 族标记词表进常量面最小起步(benchmark/held-out/test set/eval set/leaderboard 类结构性标记),标「保守默认待回填」。**B 族裁定:今日 `EvoTarget` 全集均为被测组件**(三键量的是系统整体),故 B 谓词 = `action ∈ {disable, remove}` ∧ 任意 target,reason 编码 `leakage:lazy-mechanism`,标注「全集保守默认,待回填细化」。
5. **R5 拒收理由承载** → **B2'(EvolveReport 自包含扩展),非 B1**:EvolveReport 增 `rejections?: Array<{proposalId, component, hypothesis, gate, reason}>`(自包含行:proposalId 供进程内精读;component+hypothesis 供与 candidates 行 join,因六元组无 id 字段)。导出面 = CycleRecord 新顶层键 `rejections`,挂 `candidateEvidence` 同一 flag,空则整键省略。**理由**:E1 六元组是 v6.1.0 刚发布的 APPROVED 契约,六字段闭合;claw-graph 顶层键容忍**已实测**(rc.2 §1.3-A),candidates 行内嵌套字段容忍**未测**——不为省一个键去赌未测面。**排期"落六元组"字面偏离备案**:意图(负证据带结构化拒因进证据面)满足,字面(行内承载)不采——沿 pipelineId fold 的 letter-vs-intent 先例记档。E3 进程内消费读 EvolveReport/auditLog 本就可达;导出面拒因服务外部审计叙事。
6. **R6 双 flag 确认** → `annealingBudget` + `leakageCritic`,不合并——独立可回退粒度到能力级,合并即违反排期回退纪律。
7. **R7 不引入 idFn** → 生产面不为测试便利增面;字节锁测试剥离 `id` 按字段比;若成为维护负担,v2 再议。

## 两处修正(设计修正,随本裁计生效)

- **修正 A1(§2.2 预留语义收紧)**:预留预算只做**选择面保护**——自然候选池中未探索 target 的候选优先占用预留名额;**不得无中生有合成候选**(improvement 对该 target 无信号时,预留当轮弃用)。§5「不造探索目标」延伸到「不造探索候选」——合成无源候选即编造。
- **修正 A2(§2.3 门序说明补强)**:今日候选级评分不存在(§1.3 实测),`leakage` 门序首位是给**未来接线 ProposalScorer 时**的次序保证;判据 2 的今日可测形态按 §1.3 结论执行(scoreDelta absent / 无 effect 记录 / 无候选级 score),设计表述确认即可。

## 下一步

实现任务书已投:`inbox/inbox-code/task-jarvis-v6.2.0-e2-implement-20261012.md`(按本裁定 + §7 测试策略执行)。验收走 Edith,发布按 T3 节奏(v6.2.0)。

—— Friday(Architect)2026-10-12
