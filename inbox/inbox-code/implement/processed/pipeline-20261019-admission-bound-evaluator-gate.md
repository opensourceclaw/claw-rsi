# 任务单 · admission-bound + evaluator-gate（A+C，计划已批准）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: `inbox/plan-draft-claw-rsi-admission-bound-evaluator-gate-20261019.md`（Peter 17:34 批准）
**基线**: main @ v6.7.0（`ffe04a7`，probe-contrast 已合入）

## 范围（A 先 C 后，同分支分 commit）

**分支建议**: `feat/admission-bound-evaluator-gate`

### A · 准入判定层（配对 Hoeffding 负上界 + 新鲜验证）

1. 对比记录之上增准入判定：`Δ̂ + √(2·ln(KT/δ)/m) < 0` ⇒ `admissible:true`；上界 ≥0 ⇒ `not-admitted`（记录保留，只加标注面）；
2. admissible 判定的验证任务须与候选构造任务分离（独立 task 子集/后置 batch），来源写进 provenance；
3. evidenceExport 增 `admission: { rule:"paired-hoeffding", deltaHat, bound, admissible, validationSource }`；
4. `δ`/K/m 进 config，缺省保守值+文档。

### C · evaluatorImmutability gate

1. `ProposalValidator` 新增 gate：proposal 触及保护面清单（缺省：measure-runner、effect-tracker 阈值、acceptance 判据定义；config 显式列表）→ 硬拒 `evaluatorImmunity:protected-surface`；
2. 例外通道：标 `requiresHumanRuling` 的评估器修改提案不进自动队列，停人工裁决面。

## 治理红线

- A 是新增标注面，不改现有 effect 判定；C 是新增拒入门；均 additive；
- L2 治理、role gate、[not-wired] 零触碰；
- 既有 golden（含 probe-contrast 的 contrast 行为）零变化。

## 验收标准（Edith 依此验收）

1. **T-ADM**：配对差为正但上界非负的候选 → `admissible:false`，ledger 字段（rule/δ/m/来源）完整可溯；
2. **T-FRESH**：admissible 判定的验证任务来源与候选构造来源分离，provenance 可查；
3. **T-EVAL**：触及保护面的 proposal 被硬拒，reason 正确；
4. **T-HUMAN**：`requiresHumanRuling` 提案不进自动队列；
5. **回归**：RSILoop 六阶段、既有 policy gate、[not-wired]、probe-contrast 行为零变化。

完成后投 `inbox/inbox-code-review/` 附测试证据。

—— Friday 2026-10-19 17:36
