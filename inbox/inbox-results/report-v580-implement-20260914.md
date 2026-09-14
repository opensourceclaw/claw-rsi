# Report: claw-rsi v5.8.0 实现（治理型 L2 度量升级）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-14
**依据**: 设计 `docs/design/v5.8.0-governed-l2-metrics-design.md`（APPROVED commit d28e694，裁决 #1–#5 全落，review M1/M2 已按稿执行）+ 实现任务书 task-v580-implement.md

---

## Completed

### T0 章程定位（README.md + IDENTITY.md）

- README 新增 `## Governance Positioning: Governed L2 (v5.8.0)` 全节，置于 One-line Positioning 与 Architecture Decision 之间——设计 §2.1 全文以 **fenced block 为源**（review M1）：标语、L1–L5 阶梯表（含 ⛔ out of scope 标注）、boundary 声明、Why governed L2 段落逐字落地。
- IDENTITY.md Domain 行追加指向：`— governed L2 (charter: README › Governance Positioning; L3–L5 out of scope, boundary crossing requires charter revision + approval)`。

### T1 first-divergence KPI（`src/diagnostics/first_divergence_kpi.ts`）

- **Ledger**：`DivergenceLedgerEntry`（cardId / mode / divergence? / recordedAt / autonomy?），路径 `.devclaw/rsi-divergence-ledger.jsonl`（effect-tracker 惯例）；`appendDivergenceLedger` + `loadDivergenceLedger`——append-only JSONL，损坏行/错形状行跳过，读取永不炸；文件缺失 → `[]`。
- **KPI**：`computeFirstDivergenceKpi(entries, stats)`——divergence 侧分母 = 被宿主召回卡（hitCount ≥ 1），分子 = 其中 avoidedCount ≥ 1；任一侧 rate 为 null（分母 0）→ verdict `"insufficient"`——**null 不报 0 伪装**（诚实边界纪律）。
- **升级门**：`evaluateDiagnosisUpgrade(kpi, evidence, opts?)` 四条件全满足才 `eligible`：① 样本 ≥ 10 ② ≥ 聚类基线（任一侧 null → 拒）③ 回写覆盖 ≥ 0.5 ④ pathAttribution 覆盖 ≥ 0.5；`reasons` 空 ⇔ eligible。**eligible ≠ enabled：本函数只判资格，绝不翻转任何开关**（裁决 #2）。
- **接线（只记录，零行为改动——裁决 #1）**：`recordCardProduction(workspace, cardId, context?)` 提供 pipeline-state + 合格（passed）参照 run 时 rebuildTrace + findFirstDivergence → mode="divergence" 含锚点；否则（含重建失败、同构无分歧、参照不合格）→ mode="clustering"，绝不虚构分歧锚点。`rsi_loop._emitErrorPatternCards` 在 sink.store 返回 cardId 后调用之，失败仅 warn 不阻断。
- **M2 更正**：`DIAG_MODE_ENABLED` 实际落点 = `trace_compare.ts:41`（注释按实测更正，非设计草稿所记位置），保持 `false` 不自动翻转。

### T2 headroom closure（`src/diagnostics/headroom_closure.ts`）

- `computeHeadroomClosure(cards, opts?)`：按 rootCauseCategory 聚合，归一化口径 **Σavoided/Σhit**（hits=0 → `closureRate: null` + trend `"insufficient"`）；trend 四态：`open` / `closing` / `capped`（rate ≥ 0.8 且全卡静默——静默近似，裁决 #3）/ `insufficient`；lastHitAt 缺失/坏值视为静默（STALE_DAYS=30 校准参数导出）。
- `saveHeadroomSnapshot`：`.devclaw/rsi-headroom-snapshots/headroom-<sanitized>.json`（冲突追加 -N）；`extractClosureCurve` 纯函数（仅 byCategory 面）。
- `dataIntegrity` 三计数（cardsTotal / cardsWithHits / cardsWithAttribution）随报告落档。

### T3 acceptance-cost 预算（`src/diagnostics/budget.ts`）

- `AcceptanceCost` 记录 + JSONL append/load（`.devclaw/rsi-acceptance-costs.jsonl`，损坏行跳过）。
- **cycles / attempts 本地可测**；`tokens` / `wallClockMs` ~~只建面不造数~~（#4）：宿主回写字段，可选缺席，本地路径不产生任何值。
- `budgetedConvergence(history, opts?)`：`paused` / `consecutiveIdleRounds` 复用 v5.7.0 `convergeCheck`；**反伪装 pendingReview**——近 BUDGET_WINDOW=3 轮（≥2 轮才判）成本严格递增或增幅 > 0.1，且 |closure 变化| < 0.02 → 该类进 pendingReview（字母序）；**窗内任一数据缺失（null/缺席）→ 该类不标记**（无数据不伪装「停滞」）。

### T4 AutonomyAnnotation（`src/diagnostics/autonomy.ts`）

- `AUTONOMY_LEVELS = ["L1".."L5"]`；`assertAutonomyLevel` fail-closed 四规则：① undefined → 收（无 annotation 键）② level ∈ {L1, L2} → 收 ③ level 越界或 targetLevel 非法 → 拒 ④ targetLevel 为 L3–L5 时 approvalRef 缺失/空白 → 拒；带审批 → 收并原样携带注解（审计可溯）。
- **三面只建字段不强制填充**（设计 §6.2）：`StatusOutput.autonomy?`（tools/rsi_status.ts）、`ImprovementProposal.autonomy?`（proposer.ts）、`DivergenceLedgerEntry.autonomy?`。

### 测试（设计 §8，17 用例）

`tests/diagnostics/governed-l2-metrics.test.ts`：T0×2（README 逐字锚 + IDENTITY 行）、T1×5（ledger IO+损坏行；接线含 loop runCycle→clustering 记录 + recordCardProduction 四分支；KPI 聚合+null；eligibility 四条件逐条；**eligible≠enabled**（DIAG_MODE_ENABLED 恒 false + 返回形状锁 `keys = ["eligible","reasons"]`））、T2×4（分类别聚合+integrity；trend 四态；快照落盘+曲线；**vendored 快照锁**）、T3×3（cost IO；pendingReview + convergeCheck 复用；数据缺失不标记）、T4×3（undefined/L1/L2 收；越界/无审批/非法 target 拒；有审批收）。

**跨仓源码锁（protocol v4.3.2 变体）**：`tests/fixtures/mem-v780-contract-section6.snapshot.md`（96 行）= mem 契约 §3 + §6 双块逐字 + 来源锚 + sha256 `cee685cc…` + 同步责任注释；rsi 测试读 vendored 快照（不裸读兄弟仓路径），mem 实现后由 mem 侧补源码锁另一侧。

## Test Results

- **新增 17/17 绿**（设计 §8 清单逐条对照）。
- **全量 vitest：36 文件 / 369 passed / 0 failed**（v5.7.0 基线 352 → +17，存量零破坏；error-pattern-sink.test.ts 兼容更新见下）。
- `tsc --noEmit` exit 0。
- **快照负验证**：篡改 vendored 快照关键字段 → 锁测试红（1 failed）→ 还原 → 全绿。
- 测试后 `.devclaw/` 无污染（ledger/快照路径经 `divergenceLedgerWorkspace` 注入 mkdtemp，不落共享 workspace）。

## 实现说明与偏差（如实记录）

1. **rsi_loop 当前记录恒 clustering**：loop 现无 pipeline-state / 合格参照 run 上下文（诊断模块孤岛事实）→ `recordCardProduction` 不带 context 调用 → 恒 clustering。divergence 分支已实现并被测试锁定，待宿主具备参照 run 数据源时自然生效——**非缺陷，是当前数据面的诚实状态**。
2. **快照取 §3+§6 双块**（设计 §4.3 清单原提 §6）：`hitCount` 在契约 §3 而非 §6；`avoidedCount` 在契约中无字面出现（§3 以 `avoided = true` 语义承载）。快照头部 scope note 记明该偏差。
3. **设计未冻结的两处形状由实现定**：`UpgradeEvidence = { divergenceCardIds, stats }`；`HeadroomCard` = CardStatLike 构造超集（§4.1 规则所需字段并集）。
4. **`divergenceLedgerWorkspace` 构造选项**（缺省 `process.cwd()`）：测试注入临时目录——沿用 v5.6.0「共享 workspace 污染」教训的防御。
5. **既有测试兼容更新**：`tests/error-pattern-sink.test.ts` 的 fake sink `store` 随接口演进（返回 `{cardId} | null`）补 `return null` + store 断言回传形状——行为语义未变。
6. **autonomy 三面均只建字段**，无任何填充逻辑（与 #5「只建字段+校验」口径一致）。

## 改动面

- **修改**：README.md、IDENTITY.md、src/error-pattern-sink.ts（store 返回 `{cardId}|null` + `readCardStats` 读面）、src/rsi_loop.ts、src/tools/rsi_status.ts、src/proposer.ts、tests/error-pattern-sink.test.ts。
- **新增**：src/diagnostics/{first_divergence_kpi, headroom_closure, budget, autonomy}.ts、tests/diagnostics/governed-l2-metrics.test.ts、tests/fixtures/mem-v780-contract-section6.snapshot.md。
- **纪律**：冻结面（设计 §7）零触碰——`extractErrorPatterns`、产卡 trigger/卡选择、DIAG_MODE_ENABLED 均原样；不改 mem/ctx/graph/rl 代码；权重侧机制未做；版本号未动（bump 归 version-bump SubStage）；未 commit 未 tag。plugin 侧（claw_rsi_plugin / pi_plugin）grep 确认无对演进接口（ErrorPatternSink.store / rsiStatus / StatusOutput）的直接依赖，无破坏。

— Jarvis (CodeAgent)
