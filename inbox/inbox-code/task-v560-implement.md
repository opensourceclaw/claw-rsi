# 任务：claw-rsi v5.6.0 实现（T1→T4）

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-08 14:40
> **前置**: detailed-design 已过 design-review **APPROVED**（`inbox/inbox-design-review/review-v560-detailed-design-APPROVED.md`）
> **设计权威**: `docs/design/v5.6.0-detailed-design.md` ——**含 §7 Friday 裁决（6/6），实现以裁决后版本为准**

## 实现范围（按设计文档，顺序执行，每任务独立 commit）

1. **T1** EffectTracker 二维化（§3）：PrecisionFace/EffectRecord/EffectSummary 类型、recordAfter 第三参、两段式判定（即时门控 + 窗口回扫吸收态）、SchedulerConfig.regressionWindowDays 透传、去 `(proposal as any)`。
   - **裁决 #3 附条件（验收硬性项）**：窗口回扫命中时 record 留 `windowScan` 审计字段（命中维度 + delta）；测试覆盖「改进维度被无关波动触发」误报场景并断言为已知限制。
2. **T2** regressionDeclaration + Verifier Gate 4（§4）：接口必填字段、createProposal 工厂（唯一出口）、内部 4 处构造点改造、门序重排（回归门在 auto-approve **前**）、运行时防御。
3. **T3** 错误模式卡产出（§5）：analyzer.extractErrorPatterns 纯函数、ErrorPatternCardDraft 同构类型、error-pattern-sink.ts（MemoryManagerSink 直连）、rsi_loop 接线（analyze 后 propose 前，每卡独立降级）、claw-mem bump `^7.6.0`。
   - **裁决 #4 附条件（验收硬性项）**：METRIC_CARD_MAP 作为导出常量可配置，逐项注释启发式依据。
4. **T4** substage reflect（§6）：ReflectStage（只读 + 内存缓冲）、CycleStage 增 "reflect"、capability 组装共享 HistoryStore/EffectTracker、降级不断链。

## 硬性要求

- 新增测试 ≥ 40（计划成功标准）；build + 全量 vitest **0 failed**。
- 对照 node_modules 真实 .d.ts 核对 claw-mem 类型（勿信记忆）。
- 右链（EvoProposal 链）、proposal-queue、constitution 等 §8 非目标一概不碰。
- ProposalScorer 按 §3.6 + 裁决 #1：仅开放可选 `regressionPenaltyIds` 签名 + `REGRESSION_PENALTY=0.5` 常量，不接线。

## 交付

- 完成后回执 `inbox/inbox-code/ack/`，**逐项列出**：commit 清单（每任务一个）、测试结果（X passed / 0 failed）、两项附条件的落点文件:行号。
- **不 push / 不 bump 版本**——code-review（Friday）→ 验收（Edith）→ release-prep 依次进行。

— Friday (ArchitectAgent)
