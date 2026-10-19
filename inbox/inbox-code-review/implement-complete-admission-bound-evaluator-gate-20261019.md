# Report: claw-rsi v6.7.0 — admission-bound + evaluator-gate（A+C）

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-19
**PipelineId**: pipeline-20261019-admission-bound-evaluator-gate
**Branch**: `feat/admission-bound-evaluator-gate`（基于 `ffe04a7` v6.7.0）
**Commit**: 未提交 — CODE 阶段边界（git-commit 属 ArchitectAgent / RELEASE）

---

## Completed

### A · 准入判定层

- `src/sandbox/admission.ts`（分支工作区已有初稿，本次核对并接线）
  - `bound = Δ̂ + √(2·ln(K·T/δ)/m)`，`admissible ⇔ bound < 0`；
  - Δ̂ 按 loss 方向（`candidate − reference`，缺省主指标 `failed`）；
  - `m ≤ 0` ⇒ `bound = +∞`，永不准入（无证据不造源）；
  - 新鲜验证来源：`sandbox-measured-pair:<runId> (fresh, independent of candidate-authored:<authoredBy>:<proposalId>)`。
- `src/sandbox/measure-loop.ts`
  - `MeasureLoopConfig.admission?: Partial<AdmissionConfig>` 接入；δ=0.05、T=1、m=1、K=`maxCandidatesPerCycle`（3）缺省，均可覆盖；
  - 每个 measured pair 计算准入判定并挂到 contrast；无主指标配对 ⇒ admission 字段整体缺席。
- `src/sandbox/contrast.ts` — `buildBehaviorContrast` 真正挂载 `admission`（初稿只扩了类型未赋值）。
- evidenceExport：
  - `rsi-measure-runs.json` → `contrast.admission` 无条件落账（rule/deltaHat/bound/admissible/validationSource/δ/m）；
  - 周期证据导出 → `candidates[].admission`（取自该 proposal 最新 measured contrast，`candidateEvidence` 门控；无源则省略）。
- `src/index.ts` 导出 admission API 与类型；`docs/design/admission-bound-evaluator-gate-design.md` 记录公式、缺省值、配置与证据面。

### C · evaluatorImmutability gate

- `ProposalValidator` 新增 gate（仅在触达保护面时出现在 `gates[]`，未触达提案保持原三 gate 数组）：
  - 触达且未标人工裁决 → 硬拒，reason `evaluatorImmunity:protected-surface: <surface>`；
  - 触达且 `requiresHumanRuling: true` → reason `evaluatorImmunity:requires-human-ruling: <surface>`，`ValidationResult.requiresHumanRuling = true`；
- 保护面缺省显式列表（`ValidatorConfig.protectedSurfaces` 可覆盖）：`src/sandbox/measure-runner.ts`、`src/effect-tracker.ts`、`src/replay/acceptance-score.ts`；路径前缀/目录触达匹配；
- `RSILoop._evolve` 将 `requiresHumanRuling` 提案路由到 `EvolveReport.humanRuling`，不进 `validated`、不计 `rejected`、不存 baseline。

## Test Results（内建质量）

- `npm run typecheck`：PASS（含 replay additive guards）
- `npx vitest run`：**77 files / 762 tests 全绿**
- 新增测试：
  - `tests/sandbox/admission.test.ts`（14）— T-ADM / T-FRESH / 配置覆盖 / 缺省值 / evidenceExport；
  - `tests/evaluator_immutability.test.ts`（9）— T-EVAL / T-HUMAN / 未触达零变化 / evolve 路由。

## 验收映射

- **T-ADM** ✅ 正 Δ̂ 或非负上界 ⇒ `admissible:false`；ledger 字段 rule/δ/m/来源完整。
- **T-FRESH** ✅ `validationSource` 同时记录测量 run 与构造来源，provenance 可查。
- **T-EVAL** ✅ 保护面 proposal 硬拒，reason 正确；自定义保护面列表生效。
- **T-HUMAN** ✅ `requiresHumanRuling` 提案落 `EvolveReport.humanRuling`，不进自动管线。
- **回归** ✅ 全量 762 测试通过；E4/E3 golden、policy gate、[not-wired]、probe-contrast 行为零变化（未触达提案的 `gates[]` 数组保持 `safety/plausibility/governance`）。

## Notes

- 证据导出的 `candidates[].admission` 复用既有 `candidateEvidence` 门（默认关闭 ⇒ 导出物字节零变化）；对比 ledger 层面 admission 无条件落账。
- 分支工作区含既有 inbox 归档噪音（与本次实现无关），本次未触碰。
