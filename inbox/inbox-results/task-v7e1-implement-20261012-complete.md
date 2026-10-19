# Report: claw-rsi v7 E1 — 证据六元组实现 completed

**Status**: completed（未 commit/未 push——走管线：Edith 验收 → Karen 排版/发布按 T3 节奏）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-10-12
**依据**: `inbox/inbox-code/task-jarvis-v7e1-implement-20261012.md` + 设计 APPROVED（`docs/design/v7-e1-evidence-six-tuple-design.md`）+ 裁定（`inbox/inbox-design-review/friday-designreview-v7e1-20261012.md`）
**Baseline**: `08a649f`（设计 commit `0d942ad` 之后）
**PipelineId**: task-jarvis-v7e1-implement-20261012

---

## 交付物（工作树未提交，待管线）

**改（6 文件）**：
- `src/evolution/types.ts` — `ComponentTag` 词表 + `COMPONENT_TAGS` + `isComponentTag` + `TARGET_TO_COMPONENT` 常量 + `CandidateEvidence` / `CandidateCostDelta`。
- `src/interop/cycle-evidence.ts` — `CycleRecord.candidates?` 顶层键 + `SCORE_DELTA_PRIMARY_KEYS` 常量 + `buildCandidates` 组装 + `BuildCycleRecordInput`/`CycleEvidenceInput.includeCandidates` 透传。
- `src/rsi_loop.ts` — `RSIConfig.candidateEvidence?`（缺省 false）。
- `src/scheduler.ts` / `src/capability/rsi-capability.ts` — 两调用点透传 `includeCandidates: config.candidateEvidence`。

**增**：
- `tests/cycle-evidence-candidates.test.ts`（A–C 组 11 例）。
- `tests/fixtures/rsi-cycle-candidates.json` + `rsi-cycle-candidates.anchors.md`（ON-state 锁）。
- `scripts/evidence-interop-smoke.mjs`（D 组：+E1 候选容忍导入段）。

## 范围逐项（任务书 §2-§9）

1. **类型/分类学**（§2.1/2.2）：9 值白名单闭集 + 全函数映射（mem→memory/cog→context-management/rl→control-flow/harness→config/protocol→config），标注「保守默认，待数据回填」。
2. **CycleRecord 扩展**（§2.3/2.4/2.5）：顶层 additive `candidates?`；组装遍历 `evolve.proposals`（**全候选**，非仅 validated）⇒ 被拒候选以 `accepted:false` 保留（负证据）；`evolve===null`/空候选 ⇒ 整键省略；保序确定性。
3. **flag 分层**（§3）：外层 `evidenceExport` + 内层 `candidateEvidence`；export-on+cand-off 逐字节等于 rc.3。
4. **fixture**（§7）：新 ON-state fixture = rc.3 fixture + `candidates`。
5. **测试 A–D**（§8）：见下。
6. **附：`EffectRecord.delta` 实测**（裁定 4）：见「实测记录」。

## Test Results（内建质量）

- **仓根** `npx vitest run`：**524 passed（52 文件，0 失败）**。
- **`npx tsc --noEmit`**：rc=0 · **`npm run build`**：rc=0。
- **C1′**：cand-off 输出 deep-equal `rsi-cycle-minimal.json`（rc.3 字节锁）；**C2′**：cand-on deep-equal 新 fixture；**A1**：负证据保留断言；**C3**：白名单守卫 + 映射目标全在词表。
- **D 真包 smoke（非 CI）**：`RSI_CLAW_GRAPH_MODULE=…/claw-graph/dist/src/index.js node scripts/evidence-interop-smoke.mjs` → **RESULT: PASS**；[6]/[7] 段证 `candidates` 顶层键经真包 `importRunLedger` **容忍**（`status=imported`，未泄入 run-root attrs）。
- **零新依赖**：组装仅用既有 `history-store`/`evolution/types`。

## 实测记录：`EffectRecord.delta` 实际形状（裁定 4 要求）

`dist/effect-tracker.js` 实测（`storePending` + `recordAfter`）：
- `typeof delta === "object"`，非数组，非标量 → **对象分支**；
- 键 = 调用方传入的 metric 名（标准快照三键：`healthScore`/`coverageScore`/`performanceScore`）；
- 值 = number（delta 值）。
- 结论：`SCORE_DELTA_PRIMARY_KEYS = ["healthScore","coverageScore","performanceScore"]` 优先级列表覆盖标准指标，标注「保守默认，待数据回填」。

## 语义注记（请 Friday 确认）：scoreDelta 的 absent vs null

裁定 #2 定义「`absent`=无源、`null`=有记录无值」，裁定 #4 称「主键不存在 ⇒ absent + 记 warning」。二裁定在「效应记录存在但主键缺失」场景字面张力。本实现取**最大化调和**：
- **无效应记录**（`rec.effect == null`）⇒ **省略**（无源，absent）；
- **有效应记录但主键缺失** ⇒ **显式 `null`**（有记录无值，裁定 #2）+ **warning**（裁定 #4）。

若 review 期望该场景落 absent 而非 null，一行可切（改 `entry.scoreDelta = null` 为省略 + warning）。

## 红线遵守

- **GAI**：六元组只读候选事实（`evolve` + `HistoryStore` tolerant 读），不写回候选内容；
- **不 push**（走管线）；**未 commit**（工作树留待管线；6 改 + 3 增，未触 `docs/` 设计文本）；
- 阈值/映射全集中常量面（`SCORE_DELTA_PRIMARY_KEYS`/`TARGET_TO_COMPONENT`）标注「保守默认，待数据回填」；
- 零新依赖；`evidenceExport` 缺省行为逐字不变。

— Jarvis (CodeAgent) 2026-10-12
