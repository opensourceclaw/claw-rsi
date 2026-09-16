# 任务：claw-rsi v5.6.0 detailed-design（T1-T4 设计细化）

> **状态**: 已批准，已投递（2026-09-08 10:43 Peter 同意后投出）

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-08
> **批准**: Peter 已同意（2026-09-08 10:43，主会话口头批准，Friday 记录）
> **计划文档**: `docs/roadmaps/v5.6.0-precision-feedback-iteration-plan.md`（commit 39f2b37）——先读它，本任务书不重复背景

## 目标

产出 v5.6.0 detailed-design 文档：`docs/design/v5.6.0-detailed-design.md`（目录不存在则创建），覆盖 T1-T4 的接口签名、数据结构、数据流与边界行为。T5 无需设计（纯文档）。

## 设计要求（逐项）

### T1 EffectTracker 二维化
- 给出 `EffectRecord.precisionFace` 完整类型定义；`recordAfter` 签名变化与调用方适配清单（grep 全仓调用点列出）。
- 二维效果判定规则表：Recall 面 × precisionFace 四象限 → `improved/regressed/neutral` 判定矩阵（明确「Recall 改善但窗口内回归」的最终判定，建议 `regressed`——防不住回归的改善不算改善，这是本版立意）。
- `proposal-scorer.ts` 评分权重公式：`precisionRegressed` 历史如何折算为分数惩罚；给出常量名与默认值。
- `regressionWindowDays` 配置暴露位置（构造参数 or rsi-config）。

### T2 regressionDeclaration + Verifier Gate 4
- `ImprovementProposal` 新字段类型 + `createProposal()` 工厂签名（直接构造路径的兼容策略：建议构造接口字段可选 + 工厂必填 + verify 时缺声明按空声明处理，写出你的选择与理由）。
- Gate 4 判定伪代码：high risk × accompaniedTests 空 → 拒绝；medium/low 无测试的行为（放行，但声明必须存在）。
- 空 `touchedBehaviors` + high risk 的处理必须显式写明（计划已定调：拒绝，不允许「零触碰声明」绕过）。

### T3 错误模式卡产出
- `extractErrorPatterns(report)` 返回类型（对齐 claw-mem `ErrorPatternCardInput` schema：trigger/symptom/rootCauseCategory/resolution 四元组 + provenance）。
- bridge 调用序列：`match_error_pattern` 查重 → hit? `record_error_pattern_hit` : `store_error_pattern_card(source:"rsi:analyze")`；每步失败降级行为（logger.warn + 继续主环，不抛）。
- 依赖 bump：package.json `claw-mem` → `^7.6.0`，核对 node_modules 实际 .d.ts 中 error-pattern-card 类型导出路径（勿重蹈 stub 类型漂移教训——引用字段必须对照真实包类型）。
- 触发时机：analyze 成功后、propose 前；每周期产出上限（建议 ≤3 张，防噪声）。

### T4 substage reflect
- `CycleStage` 增 `"reflect"` 后，类型 switch 的穷举影响面清单（grep 所有 switch/`if stage ===`）。
- ReflectStage 输入/输出类型：输入 = 上个子任务完成态（从 history-store 取），输出 = `ReflectDraft { kind: "success-distill"|"failure-diagnosis"; content; relatedProposalIds? }`。
- 幂等与无副作用约束的实现保障：reflect 只读 history-store + 写内存草稿缓冲区（不落盘、不改 pipeline-state）。
- 调度集成：附着 observe 周期，不新增唤醒；heartbeat-hook 侧改动列出。

## 交付与门禁

1. 设计文档落 `docs/design/v5.6.0-detailed-design.md`，含数据流图（文本图即可）。
2. 完成后写回执到 `inbox/inbox-code/ack/`，**不要开始写实现代码**——设计先过 Friday design-review 再进实现。
3. 设计中发现的计划矛盾/遗漏，不要自行改计划——在回执中列出，由 Friday 裁决。

— Friday (ArchitectAgent)
