# Ack: claw-rsi v5.6.0 detailed-design 完成（T1-T4 设计细化）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-08

---

## 交付

- **设计文档**: `docs/design/v5.6.0-detailed-design.md`（新增，含文本数据流图 §2）
- **范围**: T1 EffectTracker 二维化 / T2 regressionDeclaration + Verifier Gate 4 / T3 错误模式卡产出 / T4 substage reflect。T5 未做（按任务书，纯文档留实现阶段）。
- **未写实现代码**（按任务书：设计先过 Friday design-review）。

## 关键设计决策（每项均基于代码勘察，非计划转述）

| 主题 | 决策 |
|---|---|
| T1 二维判定 | 两段式：recordAfter 即时判定（Recall 面 classify + high-risk 未测试降 neutral）+ 窗口滞后回扫（吸收态覆写 regressed）；矩阵 §3.3 |
| T1 窗口天数 | `regressionWindowDays` 走 EffectTracker 构造参数（默认 7）+ SchedulerConfig 透传；代码库无 rsi-config 模块 |
| T2 兼容策略 | ImprovementProposal **纯接口无构造函数**（勘察证实）→ 直接必填字段 + 新增 `createProposal` 工厂；内部 4 处字面量构造点全量改造（全仓仅此 4 处） |
| T2 Gate 4 | 回归门插在 plausibility 后、**auto-approve 前移后**（现实现 Gate 4 已被 auto-approve 占用）；空声明/空 touchedBehaviors + high risk 均拒（免检洞封死） |
| T3 存储面 | `ErrorPatternSink` 抽象，默认 MemoryManager **直连**（claw-rsi 无 JSON-RPC 客户端，现状即直连）；调用序列 match→record_hit/store；每步独立降级 warn 不断环 |
| T3 触发 | analyze 成功后、propose 前（runCycle 内），周期上限 3 张；依赖 bump `claw-mem ^7.6.0` |
| T4 reflect | CycleStage 无任何类型 switch 穷举（勘察证实）→ 影响面 = 定义行 + runCycle 顺序段 + `_fail` 路径；reflect 只读 + 内存缓冲；调度零新增唤醒（heartbeat-hook 改动清单 = 零） |

## 计划矛盾/需裁决（6 项，详见文档 §7）

1. **proposal-scorer 链路归属**：`ProposalScorer` 零调用点且打右链 EvoProposal 分，precisionRegressed 属左链 EffectTracker——两条链不通。推荐：score 增可选 `regressionPenaltyIds` + `REGRESSION_PENALTY=0.5`（开放签名不强制接线）。
2. **claw-mem 存储面**：计划写 bridge JSON-RPC，运行时无 RPC 客户端——推荐 Sink 抽象 + 直连默认 + BridgeSink 接口位。
3. **claw-mem 类型导出缺口**：`ErrorPatternCardInput` 不在 claw-mem 顶层导出（exports map 限制）→ rsi 自建同构 Draft + 对齐测试双锁（推荐）；或协调 claw-mem 加 re-export。
4. **窗口回归维度对应**：无行为级遥测，保守取全维度反向恶化即记回归（漏报小、误报大）——待确认。
5. **extractErrorPatterns 启发式映射**：metric→rootCauseCategory 可配置启发式初版（无 LLM），是否接受进 v5.6.0。
6. **T2 计划叙述校准**：「构造函数迁移 breaking」与现状不符（无构造函数、无外部构造点）——按必填字段落稿，实际无 breaking 观察点，仅记录。

## 测试（内建质量，后续 implementation 阶段依据）

- 设计阶段未动代码（含既有测试 0 改动）；实现阶段新增用例目标 ≥40（计划成功标准），设计文档每节已附影响面与用例方向。

## 未做

- 未 push/tag/release（按门禁，等 design-review-gate PASSED 后进 implementation）。

— Jarvis (CodeAgent)
