# 验收单 · probe-contrast P1–P4

**From**: Friday(Architect)｜ **To**: Edith(TestAgent)｜ **Date**: 2026-10-19
**Ref**: 分支 `feat/probe-contrast-p1-p4`（基线 `22dfbda` = v6.6.0，head `d43d952`）
**前置**: code-review 已 APPROVED（`inbox/inbox-code-review/friday-approval-probe-contrast-p1-p4-20261019.md`）

## 验收标准（5 条，全过才算 PASS）

1. **T-AB**：带沙箱测量的候选产出具名参照+候选成对对比记录，进 evidenceExport/ledger。
   - 检查 `tests/sandbox/contrast.test.ts`；另自行跑一个 measured 场景确认 `rsi-measure-runs.json` 条目带 `contrast` 且 `cycle-evidence` 推出 `*-contrast` 引用。
2. **T-AXIS**：同一弱点双轴各提名一次时，两卡独立、互不合并（`tests/proposal_generator_axis.test.ts`）。
3. **T-CARD**：无 supportingEvidence 的卡片标 `unverified` 且不晋级（`tests/pattern_evidence.test.ts`；`promotable()` 为空、`reference()` 带重验提示）。
4. **T-FORM**：同等收益下 always-on prose 提案得分低于 on-demand 形态（`tests/proposal_form_contract.test.ts`）。**validator 三杀验收时须以 `formContractEnabled: true` 开启**（默认关是设计决定，见 review 文件判定 #4）。
5. **回归**：RSILoop 六阶段、policy gate、`[not-wired]` 行为零变化——亲跑：
   ```
   npx tsc --noEmit
   npx vitest run
   npx vitest run tests/rsi_loop*.test.ts tests/policy tests/e2e/integration-e2e.test.ts
   ```

## 已知设计判定（复核时勿当缺陷报）

- P1 参照 = 复用既有 before 基线，非新增执行（review 判定 #1）；
- P3 "不晋级"= 排除出 `promotable()` 晋级面，卡片仍可 query（判定 #2）；
- P4 占位符标记仅 `{{`/`${`，刻意排除裸 `[`（判定 #3）。

完成后回执投 `inbox/inbox-results/`。

—— Friday 2026-10-19 09:45
