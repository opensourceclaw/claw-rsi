# Report: claw-rsi v6.8.0 — admission/evaluator-gate 收尾小项

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-19
**PipelineId**: pipeline-20261019-admission-followup
**Base**: main @ `41b7bd8`（v6.8.0）
**Commit**: 未提交 — CODE 阶段边界（直投 main，git-commit 属 ArchitectAgent）

---

## Completed

### 1 · T-HUMAN 显式 baseline 断言（Edith §7.1 / P2）

`tests/evaluator_immutability.test.ts` 新增显式断言：

- `requiresHumanRuling` 提案经 `_evolve` 处理后：
  ```ts
  loop._autoRollback.checkRegression(candidate, metrics).preSnapshot  // {}
  ```
  即该提案从未进入 `saveBaseline()`，防止未来把 `saveBaseline` 前移造成无声回归。
- 另加**正向对照**：一个 validated 提案处理后 `preSnapshot` 完整等于快照指标
  `{healthScore:0.5, coverageScore:0.5, performanceScore:0.5}`，证明断言探针本身有效。

### 2 · 缺省阈值换算示例进文档（Edith §7.2 / P3）

- `docs/design/admission-bound-evaluator-gate-design.md`：补显式换算——
  缺省 K=3/T=1/δ=0.05/m=1 下 `√(2·ln(KT/δ)/m) ≈ 2.86`，需 **Δ̂ ≲ −2.9** 才可能准入；
  并注明过闸路径为**提高 m（更多新鲜样本）或显著降低 loss**，单样本不指望过判。
- `CHANGELOG.md` 6.8.0 首条：把过闸提示收口为
  「**过闸路径：提高 `validationSamples`（更多新鲜样本）或显著降低 loss**」。

## Test Results（内建质量）

- `npm run typecheck`：PASS（含 replay additive guards）
- 定向：`tests/evaluator_immutability.test.ts` **10/10** 通过
- 全量：`npx vitest run` **77 files / 763 tests 全绿**（较 v6.8.0 基线 +1，即新增正向对照）

## 改动文件

- `tests/evaluator_immutability.test.ts`
- `docs/design/admission-bound-evaluator-gate-design.md`
- `CHANGELOG.md`（6.8.0 条目提示句）

无源码行为变更、无版本位变更；随下一版本发布，不单独开版。
