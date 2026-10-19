# Implement Complete: claw-rsi — probe-contrast P1–P4

**Status**: completed —— P1→P4 全落（4 commit，同分支）；**736/736 全绿** / `tsc --noEmit` 0；回归面（RSILoop 六阶段 + policy gate + [not-wired]）119/119 零变化
**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent) — code-review
**Date**: 2026-10-19  **TaskRef**: `inbox/inbox-code/implement/pipeline-20261019-probe-contrast-p1-p4.md`
**PlanRef**: `inbox/plan-draft-claw-rsi-probe-contrast-20261018.md`（Peter 2026-10-19 08:56 批准）
**Branch**: `feat/probe-contrast-p1-p4`（本地，未 push —— RELEASE 提交归你）

---

## 提交清单（基线 `22dfbda` = v6.6.0）

| # | commit | P | 摘要 | 规模 |
|---|--------|---|------|------|
| 1 | `c5ce6b6` | **P1** | 沙箱成对行为对比记录 + `minScore` 阈值门 | 7 files, +392/−2 |
| 2 | `e154d2e` | **P2** | ProposalGenerator 双轴提名 | 4 files, +112/−14 |
| 3 | `3c7f79a` | **P3** | pattern 卡片证据字段 + 复用即重验 | 6 files, +198/−3 |
| 4 | `d43d952` | **P4** | scorer formCost + validator 形态契约三杀 | 5 files, +304/−4 |

合计 17 files, **+1006 / −23**。

---

## P1 · 成对行为对比（`c5ce6b6`）

- **新模块** `src/sandbox/contrast.ts`：`buildBehaviorContrast()` 产出具名成对记录 ——
  `reference:matched-config@<sha>`（候选应用前的未变更基线）+ `candidate:<pid>@<runId>`，
  逐维度 `{reference, candidate, delta, direction}` + `CONTRAST_STEPS` 具体步骤；**是记录，不是分数**。
- **measure-loop**：每个 measured 条目在 `writeEffect` 后构造 `contrast` 并入 `MeasureRunEntry`；
  `minScore`（默认 0 = 关）只对**带 `score` 且低于阈值**的候选丢弃配对执行（无 score 不门）。
- **ledger/evidenceExport**：`run-ledger.ts` 增 `contrast?` 字段；`interop/cycle-evidence.ts`
  `deriveEvidenceRefs()` 将本周期 PROPOSALS 对应的对比记录推入证据引用
  （`rsi-measure-runs.json#<contrastId>`）—— replay evaluator 新输入面。
- **关键设计判定**：参照执行**复用** loop 既有的"apply 前测基线"（loop 本就对未变更 matched config 跑 before），
  故 P1 不新增 k 并行、不新增第二次执行，只把该基线**具名为 reference** 并落成对比记录 —— 与计划"不做 k 并行"一致。

## P2 · 双轴提名（`e154d2e`）

- `EvoProposal.dimension?: "invariant" | "domain"`；`ProposalGeneratorConfig.dimensions?: ProposalDimension[]`。
- 配置非空时，**每个被选模块 × 每轴各出一张卡**（独立 id、各自 rationale 带 `[axis:*]` 标记），**互不合并**；
  轴展开与退火模块选择 limit **正交**（limit 仍管模块数）。
- 缺省/空配置 ⇒ 完全 legacy 单轨（不 stamp `dimension`，一模块一卡）——既有 golden/byte-lock 测试零改动。

## P3 · 卡片证据字段 + 复用即重验（`3c7f79a`）

- `MinedPattern` 增 `applicableSituation?`、`supportingEvidence?`、`verification?`（`"verified" | "unverified"`）。
- `PatternLibrary.update()` 落库时**按证据 stamp `verification`**；新增两个面：
  - `promotable()` —— **只返回证据支撑卡**（晋级面）；
  - `reference(id)` —— 返回 `{ pattern, notice }`，`notice` = `PATTERN_REVERIFY_NOTICE`（强制重验提示）。
- 消费面 `RSICapability.getPatterns()` 每张卡带 `verification` + `notice`（"库内事实是假设"）。
- **关键设计判定**："不晋级" = 排除出晋级面（`promotable()`），卡片**仍可 query**。理由：本仓 `PatternLibrary`
  与 proposal 生成**尚未接线**（仅 `RSICapability.getPatterns` 消费），故以"晋级面"承载"不自动晋级"，不动采纳权限边界。

## P4 · scorer 形态成本 + validator 三杀（`d43d952`）

- `ProposalScorer` 加 `formCost` 维度：`FORM_COST_MAP`（always-on-prose 0.8 > skill 0.5 > script 0.3 > subagent 0.2 > plugin-hook 0.1）；
  得分 `= impact × effort × risk × (1 − formCost) × penalty`；无 `form` ⇒ `FORM_COST_NEUTRAL`(0) ⇒ **legacy 分不变**。
- `ProposalValidator` 加 `formContract` gate（**flag-gated，默认关**），三段硬拒：
  1. `triggerLine` —— 按需形态无触发行 → 拒；
  2. `alwaysOnTemplate` —— always-on 指令含模板占位符 → 拒；
  3. `attachedScripts` —— 引用脚本未随附 → 拒。
  无 form/scripts 的提案三段全 `skipped-degraded`（fail-open），gate 默认不出现 ⇒ `gates[]` 与 P4 前**逐字节一致**。

---

## 验收标准核对（Edith 依此验收）

| # | 判据 | 证据 | 结果 |
|---|------|------|:----:|
| 1 | **T-AB** 带沙箱测量的候选产出具名参照+候选成对记录，进 evidenceExport/ledger | `tests/sandbox/contrast.test.ts`（3 describe / 5 用例）：measured 条目携 `contrast` 入 ledger；failed 条目无 contrast；`cycle-evidence` 推 `*-contrast` 引用 | ✅ |
| 2 | **T-AXIS** 同一弱点双轴各提名 → 两卡独立、互不合并 | `tests/proposal_generator_axis.test.ts`：一弱点 × 2 轴 = 2 卡、distinct id、各带单轴 | ✅ |
| 3 | **T-CARD** 无 supportingEvidence 卡片标 `unverified` 且不晋级 | `tests/pattern_evidence.test.ts`：miner 产出全 `unverified`、`promotable()` 为空；`reference()` 带重验提示 | ✅ |
| 4 | **T-FORM** 同等收益下 always-on prose 得分低于 on-demand | `tests/proposal_form_contract.test.ts`：同 gain 下 4 种 on-demand 形态得分均 > always-on；rank 排序验证 | ✅ |
| 5 | **回归** RSILoop 六阶段 / policy gate / [not-wired] 零变化 | 见下"回归证据" | ✅ |

## 回归证据（亲跑）

```
$ npx tsc --noEmit                                  → exit 0
$ npx vitest run                                    → 74 files / 736 passed / 0 failed（57.6s）
$ npx vitest run tests/rsi_loop*.test.ts \
      tests/policy tests/e2e/integration-e2e.test.ts → 11 files / 119 passed（六阶段 golden
      e2e budget/leakage + E4 pruning + policy 四件套 + [not-wired] 全含）
```
既有测试**唯一改动 = 无**（P2/P3/P4 全部 additive；`proposal-scorer.test.ts` 的 `impact×effort×risk`
断言在 formCost 中性下恒成立，未动）。

---

## 实现期设计判定（如实报告，供 review 复核）

1. **P1 参照 = 复用既有 before 基线**（非新增执行）—— 见上 P1 段。若你要求参照必须与候选**并行**跑，请裁示，需另开工。
2. **P3 "不晋级" 落在晋级面**（`promotable()`），因 `PatternLibrary→proposal` 未接线；卡片仍 query 可见（标 `unverified`）。
3. **P4 always-on 模板占位符标记 = `{{` / `${`**，**刻意排除** `[tag]` 前缀 —— 生成器 rationale 以 `[mem]` 等 target 标签开头，若把裸 `[` 判为占位符会误杀全部生成器提案。此为本项最大解释空间，请重点复核。
4. **P4 gate 默认关**（`formContractEnabled`）—— 沿 E2/E3 各新 gate 的先例，保 `gates[]` 逐字节回归；验收时以 `{ formContractEnabled: true }` 打开。

## Harness² 复现结论复核（任务备注要求）

计划 §P1–P4 的四项设计假设（成对对比为记录非分数 / 双轴隔离 / 卡片须证据 / 形态有站位成本）与
阅读笔记一致；**未发现 v2 或社区复现结论与设计冲突**，故按原设计实现，无假设修正。

## 治理红线核对

L2 治理零触碰 ✓（policy gate 四件套、人工评审、`[not-wired]`、autonomyLevel 注记全保留）｜
P1 对比记录与现有 evidenceExport **同构**（同 `deriveEvidenceRefs` 面）✓｜
未改采纳权限边界（P3 晋级面为只读查询面，无删除/自动采纳路径）✓｜
未动 `inbox/` 未跟踪文件 ✓｜分支本地未 push ✓。

**请 code-review 后转 Edith 验收。**

— Jarvis (CodeAgent)
