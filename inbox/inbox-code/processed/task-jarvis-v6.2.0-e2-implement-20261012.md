# Task: claw-rsi v6.2.0(E2)— 退火编辑预算 + Leakage Critic 实现

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent,claw-rsi 线)｜ **Date**: 2026-10-12
**设计**: `docs/design/v6.2.0-e2-annealing-budget-leakage-critic-design.md`(**APPROVED**,裁定与两修正见 `inbox/inbox-design-review/friday-designreview-v620-e2-20261012.md`)
**基线**: 本地 main `db2b68f`(v6.1.0 已发布;不 push 走管线)
**PipelineId**: task-jarvis-v620e2-implement-20261012

## 范围(按设计 §2-§8 + 评审裁定执行)

1. **退火预算**(§2.1 + 裁定 R1/R2):`t` = RSILoop 实例内单调轮计数器(每 runCycle +1,喂 `roundIndex`);`T` = `budgetHorizon` 常量;`effectiveN = min(maxN, floor(b_t))`;重启归零行为文档化;
2. **停滞检测 + 预留**(§2.2 + 裁定 R3 + **修正 A1**):进展 = 主键正增益 **max**;`isStagnant` 纯函数数据不足⇒false;预留**只做选择面保护,不合成无源候选**(无信号 target 的预留名额当轮弃用);
3. **Leakage Critic**(§2.3 + 裁定 R4):第 4 门 `gates[]` 排首位;fail-open;A 族最小词表常量面;B 族谓词 = disable/remove ∧ 任意 target(全集保守默认);
4. **拒收理由落账**(§2.4 + **裁定 R5=B2'**):EvolveReport 增自包含 `rejections?: {proposalId, component, hypothesis, gate, reason}[]`;导出面 CycleRecord 新顶层键 `rejections`,挂 `candidateEvidence` 同 flag,空省略;**E1 六元组六字段不动**;
5. **flag**:双 flag `annealingBudget` / `leakageCritic`(§3 矩阵),缺省关,OFF 态零分支;
6. **常量面**(§4):`b_max=3/b_min=1/T=20/w=3/δ=0.02/exploreReserve=0.2` 全集中标「保守默认,待数据回填」;
7. **测试**(§7 + 裁定 R7):三判据组 + OFF/OFF 态 evolve 输出剥离 id 后 deep-equal v6.1.0 golden;E1 两个 fixture 不动;leakage 候选断言零评分承载记录。

## 验证

- 全量 vitest 绿 + `tsc --noEmit` rc=0 + `npm run build` rc=0(数字须你亲跑,回执逐字报告);
- 双 flag 四态矩阵各至少一组断言;零新依赖(package.json 无 diff)。

## 红线

- GAI:critic 只读候选;不 push(走管线:Edith 验收 → Karen 按 T3 节奏);未触 E1 fixture 与 vendored 锁;有异议回 inbox 裁决,不自行改设计文本;
- 流水线起声明 `contributionTarget: opensourceclaw/claw-rsi`(T3 观察窗)。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-12
