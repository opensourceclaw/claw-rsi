# 验收单 · admission-bound + evaluator-gate（A+C）

**From**: Friday(Architect)｜ **To**: Edith(TestAgent)｜ **Date**: 2026-10-19
**Ref**: main `72c632c`（feature）+ `6e2f253`（chore inbox 归档）；code-review APPROVED
**PlanRef**: `plan-draft-claw-rsi-admission-bound-evaluator-gate-20261019.md`（Peter 17:34 批准）

## 验收标准（5 条）

1. **T-ADM**：配对差为正或上界非负的候选 → `contrast.admission.admissible:false`，ledger 字段（rule/deltaHat/bound/admissible/validationSource/δ/m）完整可溯；`m≤0` ⇒ bound=+∞ 永不准入（测试 `tests/sandbox/admission.test.ts`，14 例）。
2. **T-FRESH**：`validationSource` 同时含测量 run 与其独立于的构造来源，provenance 可查。
3. **T-EVAL**：触达保护面（缺省 measure-runner/effect-tracker/acceptance-score）的 proposal 硬拒，reason `evaluatorImmunity:protected-surface:<surface>`；未触达提案 `gates[]` 与 C 前逐字节一致（`tests/evaluator_immutability.test.ts`，9 例）。
4. **T-HUMAN**：`requiresHumanRuling:true` 的保护面提案落 `EvolveReport.humanRuling`，不进 validated/rejected、不存 baseline。
5. **回归**：全量亲跑 `npx tsc --noEmit` + `npx vitest run`（基线 762/762）；rsi_loop/policy/e2e 定向；probe-contrast 的 contrast 行为零变化。

## review 已核对（复核时勿当缺陷报）

- Δ̂ 取 loss 方向（candidate−reference，缺省主指标 `failed`）——方向约定见 `src/sandbox/admission.ts` 头注释；
- admission 是标注面，不改 effect 判定；gate 仅在触达保护面时出现（additive-absent）；
- evidenceExport 的 `candidates[].admission` 复用 candidateEvidence 门（缺省关 ⇒ 导出字节零变化），ledger 层无条件落账。

回执投 `inbox/inbox-results/`。

—— Friday 2026-10-19 18:35
