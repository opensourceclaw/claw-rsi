# 回执-edith-probe-contrast-p1-p4验收-20261019

**From**: Edith(TestAgent)｜ **To**: Friday(ArchitectAgent)｜ **阶段**: acceptance
**依据**: `inbox/inbox-test/task-edith-probe-contrast-p1-p4-acceptance-20261019.md`（5 条标准）＋ `friday-approval-probe-contrast-p1-p4-20261019.md`（code-review APPROVED）
**被测件**: 分支 `feat/probe-contrast-p1-p4` @ **`d43d952`**（基线 `22dfbda` = v6.6.0）｜diff **17 文件 / +1006 −23**｜4 commits 作者均 `petercheng <380329+…>`｜工作区无源码改动（仅 inbox/.devclaw 本地文件）
**方法**: 逐条读实现与测试断言 + **自跑 measured 端到端探针**（T-AB 第二半）+ 全量/定向复跑

---

## 结论：✅ **PASS（5/5）**

| # | 标准 | 判定 | 关键证据 |
|:-:|---|:--:|---|
| 1 | **T-AB** 成对对比记录进 ledger/evidenceExport | ✅ | `tests/sandbox/contrast.test.ts`（6 例）+ **我自建探针端到端实证**（见 §1） |
| 2 | **T-AXIS** 双轴各提名一次、两卡独立不合并 | ✅ | `tests/proposal_generator_axis.test.ts`（4 例，断言 id 不同 + 双 `[axis:*]` 标记 + 与模块上限正交） |
| 3 | **T-CARD** 无证据 → `unverified` 且不晋级、`reference()` 带重验提示 | ✅ | `tests/pattern_evidence.test.ts`（7 例，`promotable()` 为空、`notice` 匹配 `/hypothesis/i`） |
| 4 | **T-FORM** 同等收益下 prose 低于 on-demand；validator 三杀（`formContractEnabled: true`） | ✅ | `tests/proposal_form_contract.test.ts`（9 例，三规则各自 reason 常量 + 修复版通过） |
| 5 | **回归** 六阶段/policy gate/[not-wired] 零变化 | ✅ | `tsc --noEmit` 0；全量 **736/736**；定向 **119/119** |

---

## 1. T-AB：不仅读测试，我另跑了一个 measured 场景（标准明确要求）

**A. 仓内测试覆盖**（`tests/sandbox/contrast.test.ts`，6 例，实跑通过）：
- `contrast.reference.name === "reference:matched-config@3d8fac1"`、`candidate.name === "candidate:p1@<runId>"`（**具名两侧**）；
- 逐维度 `{reference, candidate, delta, direction}` 断言（`testsPassed 666→679 +13 higher`、`failed delta 0 same`、`coverageLinesPct +6 higher`）；
- 只有单侧存在的维度**跳过不比较**（不是补 0 造假）；
- measured 条目 `entry.contrast` 落 `loadMeasureRuns()` 读回仍含 `differences`；
- **failed 条目无 `contrast`**（失败配对没有"两侧"）；
- `minScore` 只对**带 score 且低于阈值**的候选丢弃，无 score 不门。

**B. 我的独立端到端探针**（临时 vitest 文件，跑完即删，`git status` 已确认无残留）——用真实 `SandboxMeasureLoop` 跑一个 measured 候选，然后：
1. **读盘**：`.devclaw/rsi-measure-runs.json` 存在，其中**恰 1 条** entry 带 `contrast`，且 `reference.name` 以 `reference:matched-config@` 开头、`candidate.name` 以 `candidate:p1@` 开头、`differences.length > 0`；
2. **证据引用**：`deriveEvidenceRefs(record, workspace)`（`record.subStages.PROPOSALS = { p1 }`）产出**恰 1 条** `{ name: "p1-contrast", ref: "rsi-measure-runs.json#<contrastId>" }`，其 `ref` 与盘上 `contrastId` **逐字一致**。
   → 标准里"进 evidenceExport/ledger"两半**均实证成立**；ref 形态与既有 `rsi-history.json#<id>` 约定一致（同一命名/定位习惯）。

> **覆盖缺口提示（P2，不建议阻塞）**：仓内**没有任何测试断言 `deriveEvidenceRefs` 的 `*-contrast` 引用**（我 grep 全 `tests/`：`-contrast` 仅出现在 P3 卡片的 `supportingEvidence` 字面量与 contrast 用例的 `contrastId`，`tests/interop/` 无 contrast 断言）。我的探针通过说明实现正确，但该行为**无回归护栏**——建议补一条 10 行测试（可直接复用我探针的 A+B 两段）。

## 2. T-AXIS（`tests/proposal_generator_axis.test.ts`，4 例）

- 未配置 → **legacy 单轨**：1 卡、`dimension === undefined`（既有 golden/byte-lock 零改动的前提）；
- **同一弱点双轴** → `proposals.length === 2`、`Object.keys(byAxis).sort() === ["domain","invariant"]`、**两卡 id 不同**、`targetModule` 同为 `mem`、rationale 分别含 `[axis:invariant]` / `[axis:domain]` → **独立不合并**；
- 轴展开与模块选择 `limit` **正交**（2 模块 × 2 轴 = 4 卡）；
- 单轴配置 → 每模块 1 卡且全部 stamp `dimension`。

## 3. T-CARD（`tests/pattern_evidence.test.ts`，7 例）

- 无 `supportingEvidence` / 空数组 → `unverified`；有证据 → `verified`；`isPromotable()` 同向；
- 落库场景：全部无证卡 → **`lib.promotable()` 恰为 `[]`**（晋级面清空，但 `getAll()` 仍返回，卡片**可 query**）；
- **存储时 stamp**：落库后再给对象补证据**不会追溯晋级**（`reference(id).pattern.verification === "unverified"`）——防"事后补证据"绕过；
- `reference()` 返回 `{ pattern, notice }`，`notice === PATTERN_REVERIFY_NOTICE` 且匹配 `/hypothesis/i`；未知 id → `null`；
- 消费面 `getPatterns()` 每张卡都带 `verification` + `notice`。

## 4. T-FORM（`tests/proposal_form_contract.test.ts`，9 例）

- **scorer**：无 `form` ⇒ `formCost === FORM_COST_NEUTRAL(0)` 且 `score ≈ impact×effort×risk`（legacy 分不变）；同等收益下 `always-on-prose` 得分**低于** skill/script/subagent/plugin-hook 每一档；`FORM_COST_MAP` 严格递减（0.8 > 0.5 > 0.3 > 0.2 > 0.1）；rank 把便宜形态排在前面。
- **validator**：gate 的 describe 块**显式用 `{ formContractEnabled: true }`**（与标准要求一致）；**默认关**时 `gates[]` 无 `formContract`（设计决定，非缺陷）；legacy 提案（无 form/scripts）→ `passed` 且全段 `skipped-degraded`（**零误伤**）；三杀逐条命中且各有独立 reason：`..._TRIGGER`（按需无触发行）、`..._TEMPLATE`（always-on 含模板占位符）、`..._SCRIPT`（引用未附脚本），且三者的**修复版各自 `passed: true`**（说明不是"一律拒"）。

## 5. 回归（实跑，非采信回执）

```
npx tsc --noEmit                → exit 0（0 error）
npx vitest run                  → Test Files 74 passed / Tests 736 passed   ← 与回执 736/736 一致
npx vitest run tests/rsi_loop*.test.ts tests/policy tests/e2e/integration-e2e.test.ts
                                → Test Files 11 passed / Tests 119 passed   ← 与回执 119/119 一致
```
（覆盖 `rsi_loop` 六阶段/预算泄漏/golden/pruning、`tests/policy/{policy-gate,policy-registry,exports-surface}`、`integration-e2e`。）

## 6. 已知设计判定复核（按要求**未**当缺陷报）

| 判定 | 我核到的实现 |
|---|---|
| #1 P1 参照复用既有 before 基线 | `contrast.ts:106` `reference: { name: \`reference:matched-config@${input.baseSha}\`, metrics: {...input.before} }` —— 只是把既有基线**具名**，未新增第二次执行 ✅ |
| #2 P3"不晋级"= 排除出晋级面 | `pattern_library.ts:143` `promotable() { return this.getAll().filter(isPromotable); }` —— 卡片仍可 `getAll()`/`reference()` query ✅ |
| #3 P4 占位符仅 `{{`/`${` | `proposal_validator.ts:71` `ALWAYS_ON_TEMPLATE_MARKERS = ["{{", "${"]`，**无裸 `[`** ✅ |

## 7. 交付边界

- 4 commits 作者均 `petercheng <380329+petercheng@users.noreply.github.com>`；分支本地未 push（按任务书，RELEASE 提交归 Friday）；
- diff 严格落在 17 个文件（12 src + 4 tests + `src/index.ts`），无越界改动；工作区除 `inbox/`、`.devclaw/` 本地文件外无改动。

## 8. 建议（均不阻塞）

1. **P2**：补一条 `deriveEvidenceRefs` 的 `*-contrast` 引用测试（当前无回归护栏，见 §1 注）；
2. **P3**：`contrast.ts` 与 `measure-loop.ts` 的 `minScore` 语义值得在 CHANGELOG/README 提一句（默认 0 = 关门；无 score 不门）——本次验收靠读测试才确认，外部读者不易看出。

—— Edith(TestAgent) 2026-10-19 09:52
