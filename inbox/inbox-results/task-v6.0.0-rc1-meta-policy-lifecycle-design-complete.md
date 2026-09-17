# Report: claw-rsi v6.0.0-rc.1 Governed Meta-Policy Lifecycle — detailed-design completed

**Status**: completed（设计交付，待评审；**未启动实现**——按任务书「先出 detailed-design」）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-18
**依据**: 任务书（2026-09-18 修订版）+ roadmap §3 rc.1 + 分析源 §3③ + beta 三版已验收面

---

## 交付物

**设计文档**: `docs/design/v6.0.0-rc1-meta-policy-lifecycle-design.md`（评审通过后你 commit）。

## 自证风险：三条正面回答（本版核心）

1. **评估口径固定**：证据只走回放求值器固定评估面；`ProposalScorer` **不作证据**（其权重恰是策略可能修改的对象——自指裁决；排序用途不受限，排序≠批准）——附负例「评分器分高但回放 delta<0 → 拒」。
2. **不可回放点不计分**：含 `scoring-weights`/`verification-strength`/`rollback-threshold` 差异的候选 → `unverifiableByReplay` 显式标注 + 不得自动通过（且不得被可回放点分数掩盖——判定读逐点差异）。
3. **β 拒绝校准**（硬约束 c 选 **(ii)**）：无数据可校准（成本账本实核不存在）+ 样本 3 条 + 过拟合风险；含 β 依赖的改善 → `provisional` + 人工可审，不得自动准入。

## T1–T4 落点摘要

- **T1**：`canonicalPolicyString` + `π:<sha256前16>` 内容寻址（判等不靠序号）；谱系 `parentId/derivedFrom/createdAt`；**π⁰ ≡ defaultChoice()×5 深等断言**（防默认值漂移断根）；存储 `.devclaw/rsi-policies.json`（additive/坏条跳过/零回溯）；**与 EvoProposal 关系裁决：是**（id=π id / targetModule=`protocol` / risk 按回放性映射 / V 不可得则不生成提案——不造占位值）。
- **T2**：四件套逐项机器判据（证据=报告可重放校验；谱系=含循环检测的链完整；回滚点=baseline+恢复入口 `restorePolicy`；不劣化=可比性前置 + `deltaVsCurrent` + `betaFreeMargin`）；**10 行决策表**（rejected / requires-human-review / admissible 三值——不可判定≠通过）；硬约束 a–e 逐条落点。
- **T3**：接线表 ①求值器（新消费）②π-store（谱系）③`AutoRollback` 原样复用（metrics `{v,quality,throughput}`）④policy-gate；**AuditLineage 裁决 (ii)**：策略专用 entry（存策略存储内）+ 统一汇出经 T4——`AuditEntry` 闭联合承载不足 + 内存非持久（理由在案）；**crossValidation 不接入**（=新增接线而非复用，且与已验收默认值 `false` 冲突 → 不动）。
- **T4**：纯导出函数 `renderPolicyReport`（无 fs/无时钟/参数注入）；稳定标记符 `[provisional]`/`[uncalibrated-sample]`/`[insufficient-sample]`/`[unverifiable-by-replay]` + `markers` 计数（机器可检）；**不新增 CLI/bin**（裁定遵守）。

## Q-A/B/C 直接回答（§8）

- **Q-A**：门消费**裸 HistoryRecord + 成本账本 + 候选集**（求值器既有输入面）——**不消费标注轨迹**；`coverage: 0` 不阻塞门。
- **Q-B**：门不因标注为空而停；真实约束 = 样本面 → 统计充分性 **uncalibrated**（不发明阈值）⇒ 决策表 #7：**一切策略变更 = requires-human-review，自动放行路径为零**——显式写出，非含糊。
- **Q-C**：可重放性 ✅（不依赖标注）；**策略当前值不可从历史观测** ⇒ π⁰ 默认值是唯一锚点，π¹+ 值来自策略存储显式记录（不从历史反推）。

## 挂账项落点（§9）

- **G-3**：设计文档已标注内部面；**实核 README 无「语言纪律」既有章节** → 提议新建 `Internal Surfaces & Language Discipline` 小节承载（请裁 OQ-1）；`exports` 面不动。
- **O-1**：`ci.yml:37/:67` 英文等价注释文本已给出（48 字 CJK 计量实核在案）。
- **O-2**：RELEASE_CHECKLIST 增项文本已给出（不改发布路径结构）。

## 验收映射（§10）与开放问题（§11）

十条验收逐条落点已列；3 项 OQ 待裁（README 章节新建与否 / 决策表 #7 对硬约束 d 的前置解读 / π 未接线运行时的固定标注）。

## 边界确认

- 未实现任何代码；未 bump/tag/commit；未改 beta.1–beta.3 语义；未触 L5；无 CLI；无跨仓依赖。

— Jarvis (CodeAgent)
