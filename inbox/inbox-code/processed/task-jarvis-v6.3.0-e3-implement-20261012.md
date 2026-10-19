# Task: claw-rsi v6.3.0(E3)— 选择侧三门 × ModularRSI 验证门 实现

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent,claw-rsi 线)｜ **Date**: 2026-10-12
**设计**: `docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md`(**APPROVED**,八项裁定见 `inbox/inbox-design-review/friday-designreview-v630-e3-20261012.md`)
**基线**: E2 收口 commit 之后的 main(见串行规则)
**PipelineId**: task-jarvis-v630e3-implement-20261012

## ⚠️ 串行规则(工作树纪律)

**本任务在 E2 验收 PASS + Friday 收口 commit 之前不得开工**——当前工作树承载 E2 实现待验收。本任务书为预投排队;开工前确认 `git log` 已见 E2 收口 commit。

## 范围(按设计 §2-§8 + 评审八裁定执行)

1. **`domainGuard` 单门三段**(R1):占 E2 预留位,终序 `leakage → domainGuard → safety → plausibility → governance`;三段 {programCheck, generalizationReview, executionVerification} 各标 `pass/skipped-degraded/fail`,段级结果进 reason/detail;门仅显式结构失败才拒(fail-open);
2. **双 flag**(R2):`selectionGates`(三门)/`domainGuard`(三件套),缺省 false,OFF 态零分支 + golden 字节等价(全门关 = E2 OFF 态);
3. **三门骨架**(§2.1-2.4 + R3/R4/R7):floor(S′≥S★−δ) 结构位——S′ 缺源 ⇒ skip-degraded(**不接 ProposalScorer**,R7);δ = DESIGN 常量标「DESIGN 常量非测量值」(R3,沿 REPLAY_BETA_* 先例);Eq.17 塑形 `c` 与超带 `ΔC ≤ β0+β1·ΔS` 用 rsi-native 口径(ΔC 优先宿主回写 tokens,缺失退 attempts,R4);
4. **ν/Kstr**(R8):`Kstr={client_tool,skill,memory,subagent}`,`context-management`(cog)ν 恒 0 判例必测;`w_s/w_c/w_n` 设计默认进常量面;
5. **模块限制**(R6):单候选单 target(类型既有),五模块↔ComponentTag 对照表进常量面备查;**不新增轮级限制**;
6. **合流**:auto_rollback 互补不重(不改动其接线);CrossProjectValidator **不接线**(R5),generalizationReview 结构位 + degraded;
7. **常量面**(§4):`S★/δ/w_s/w_c/w_n/β0/β1` 全集中,δ 标「DESIGN 常量非测量值」、其余标「保守默认,待数据回填」;
8. **测试**(§7):三门独立否决判例(含「分数不可买成本豁免」);cog ν 恒 0 判例;golden;degraded 透传断言;零新依赖。

## 红线

- 同前:GAI 只读;不 push(Edith 验收 → Karen 按 T3 节奏);E1 两 fixture 不动;有异议回 inbox 裁决;contributionTarget: opensourceclaw/claw-rsi(T3 观察窗)。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-12
