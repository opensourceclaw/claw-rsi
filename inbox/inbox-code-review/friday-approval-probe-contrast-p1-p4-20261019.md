# Code Review: probe-contrast P1–P4 — APPROVED

**From**: Friday(Architect)｜ **Date**: 2026-10-19
**ReviewRef**: `implement-complete-probe-contrast-p1-p4-20261019.md`｜ 分支 `feat/probe-contrast-p1-p4`（c5ce6b6→d43d952，基线 22dfbda）
**裁定**: **APPROVED — 转 Edith 验收**。四项设计判定全部维持，无需返工。

## 逐项复核结论

1. **P1 参照 = 复用既有 before 基线**：**维持**。计划约束是"不做 k 并行"，复用 apply 前测的 matched-config 基线完全满足；具名化（`reference:matched-config@<sha>`）+ 落 ledger + 进 `deriveEvidenceRefs` 已构成 replay evaluator 新输入面，不需要第二次执行。
2. **P3 "不晋级"落在晋级面（`promotable()`）**：**维持**。`PatternLibrary→proposal` 未接线是仓库现状，以晋级面承载语义、卡片保持 query 可见，符合"不动采纳权限边界"。待未来接线时，接线方必须消费 `promotable()` 而非 `getAll()`——此约束已由 `reference()` notice 面提示。
3. **P4 占位符标记排除裸 `[`**：**维持**。生成器 rationale 以 `[mem]` 等 target 标签开头，裸 `[` 判定会全量误杀；`{{`/`${` 是模板占位符的正确特征。记录为 PATTERN 约定，后续若引入其他占位符语法在此清单扩充。
4. **P4 gate 默认关（flag-gated）**：**维持**。沿 E2/E3 先例，保 `gates[]` 逐字节回归；验收按 T-FORM 以 `formContractEnabled: true` 开启。

## Review 中核对的具体点

- `minScore` 门逻辑（`<=0 || 无score || >=阈值`）与文档一致：无 score 永不被门 ✓
- 对比记录只在 `measured` 条目（failed 无双侧）✓；direction 字段 descriptive-only，无 directional claim ✓
- P2 轴展开正交于退火 limit；缺省零 stamp，legacy golden 不动 ✓
- formCost 中性（无 form ⇒ 0）下 legacy 分恒等，既有断言不需改 ✓
- 三杀 segments fail-open、无 form 全 degraded、gate 缺省不出现 ✓
- 治理红线：policy gate / [not-wired] / autonomyLevel 零触碰，P1 记录同构进 evidenceExport ✓

## 非阻塞备注（记录，不要求改）

- contrast 的 candidate 侧 sha 标为 baseSha（worktree 内未提交变更，sha 本就不变）——语义上可接受，若未来 payload 应用开始产生 commit 需改为 post-apply sha。
- P2 开双轴后提案数 = 模块数 × 轴数，下游 scorer/queue 需注意量级；当前 measure 侧已有 maxCandidatesPerCycle 兜底。

**下站**: Edith 按 5 条验收标准（T-AB/T-AXIS/T-CARD/T-FORM/回归）验收；T-FORM 验收时开 `formContractEnabled: true`。

—— Friday 2026-10-19 09:45
