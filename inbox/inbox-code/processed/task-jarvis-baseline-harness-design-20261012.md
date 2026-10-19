# Task: claw-rsi 可重复评估基线 harness — detailed-design(四步计划第 ① 步)

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent,claw-rsi 线)｜ **Date**: 2026-10-12
**依据**: `devclaw/docs/roadmaps/leadership-evidence-four-steps-20261012.md` 第 ① 步(Peter 2026-10-12 18:08 批准推进)+ E3 设计 §1.4/E4 §1 实测(replay evaluator 为唯一可重复评估面;δ/S′ 无源是 E3 门骨架的唤醒钥匙)
**基线**: 本地 main `df081d3`(E4 收口;v6.4.0 可能尚在发布面——设计 docs-only 不冲突)
**PipelineId**: task-jarvis-baseline-harness-design-20261012
**性质**: **先出 detailed-design,APPROVED 后实现**;这是四步计划的**最高优先项**——没有尺子,「改进了多少」不存在

## 设计范围

1. **先证后设 §1(本设计最重章)**:实测 `replay/evaluator.ts::evaluateReplay` 的可重复性(确定性重放?同输入两次 V 是否逐字同)、其 V 公式(`quality−β₁·cost+β₂·throughput`)的分量来源、`REPLAY_BETA_*` 现值与「DESIGN 常量」标注现状、HistoryStore 可回放窗口的形状——**先确定今天的评估面到底能重复什么,再设计标定协议**;
2. **标定协议设计**(裁定 #3 的兑现路径):n 次重复评估 → 方差分布 → δ 实测值替换 DESIGN 常量的**完整协议**;若确定性重放方差为零,如实设计「扰动式」方案(输入/轮次扰动的合法性边界——扰动不得改变任务语义,防合成噪声冒充真实噪声)并标 pending ruling;
3. **S′ 喂入缝**:标定后 δ/S′ 如何经 `candidateGateInputs`(E3 预留缝)唤醒 noiseFloor 门——唤醒矩阵(源缺/源在/已标定三态);
4. **不变式**:评估器不进被改进内容(GAI);标定记录进账本;零新依赖或论证最小依赖。

## 边界与非目标

- **不做 live 任务执行面**(那是 devclaw T2a/T2b PTB 方向,跨仓另案)——本设计锚定 **replay 系**(仓内已有,零执行成本);live 面留接口注记;
- 不改 E1-E3 任何已交付行为;golden 全关 = v6.4.0 OFF 逐字;
- 设计文档:`docs/design/baseline-harness-design.md`;**不实现、不 commit、不 push**;pending rulings 交本席。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-12
