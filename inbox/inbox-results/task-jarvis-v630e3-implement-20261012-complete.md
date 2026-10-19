# Report: claw-rsi v6.3.0(E3)— 选择侧三门 × ModularRSI 验证门 实现 completed

**Status**: completed（**未 commit/未 push**——走管线：Edith 验收 → Karen 按 T3 节奏）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-10-12
**依据**: `inbox/inbox-code/task-jarvis-v6.3.0-e3-implement-20261012.md` + 设计 APPROVED（`docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md`）+ 八裁定（`inbox/inbox-design-review/friday-designreview-v630-e3-20261012.md`）
**Baseline**: E2 收口后 main（`6639267` feat + `b6d555f` release v6.2.0；串行规则满足——E2 code-review APPROVED + Edith acceptance pass + Friday 收口 commit 均已见）
**PipelineId**: task-jarvis-v630e3-implement-20261012
**contributionTarget**: opensourceclaw/claw-rsi（T3 观察窗）

---

## 交付物（工作树未提交，待管线）

**改（4 文件）**：
- `src/evolution/types.ts` — `GateName` additive 增 `"domainGuard" | "noiseFloor" | "shaping" | "cost"`；新增 `GateSegmentStatus` / `GateSegment`；`GateResult` additive 增 `segments?` / `degraded?` / `provisional?`（v6.1.0 三门永不携带）。
- `src/evolution/proposal_validator.ts` — `ValidateOptions` 增 `selectionGatesEnabled?` / `domainGuardEnabled?` / `candidateGateInputs?`；新增 `CandidateGateInput`；`validate()` 门序插 `[leakage?] → [domainGuard?] → [noiseFloor,shaping,cost?] → safety → plausibility → governance`；私有 `_domainGuardGate` / `_selectionGates`。
- `src/rsi_loop.ts` — `RSIConfig.selectionGates?` / `domainGuard?`（缺省 false）；构造器缺省补齐；`validateAll` 透传两 flag；rejections 承载条件扩展为 `leakageCritic||selectionGates||domainGuard`（全关 ⇒ 逐字等于 E2）。
- `src/index.ts` — 导出新增常量/函数/类型（`selection_gates` 全量 + `GateSegment`/`GateSegmentStatus`/`CandidateGateInput`）。

**增（1 源文件）**：
- `src/evolution/selection_gates.ts` — 常量面（§4：`SELECTION_S_STAR/NOISE_FLOOR_DELTA/SHAPING_W_S|C|N/COST_BETA0|1/STRUCTURAL_NOVELTY_COMPONENTS/MODULE_SCOPE_WINDOW`，全标「保守默认，待数据回填」，δ/β 另标「DESIGN 常量非测量值」）+ 结构化 reason 码 + 纯函数 `isStructuralNovelty` / `resolveCostDelta` / `noiseFloorGate` / `shapingGate` / `costGate` / `evaluateSelectionGates` / `evaluateDomainGuard`。

**增（3 测试文件，34 例）**：
- `tests/selection_gates.test.ts`（20）— 合取独立否决 / ν-Kstr / 成本 / 模块范围 / 门面（Validator）/ DomainGuard / 常量面。
- `tests/noise_floor_calibration.test.ts`（5）— δ 标定协议三态。
- `tests/rsi_loop_e3_golden.test.ts`（9）— 全关字节锁 + 门面矩阵 + E1 fixture 锁。

## 范围逐项（任务书 §1–§8）

1. **`domainGuard` 单门三段**（R1）：占 E2 预留位，终序 `leakage → domainGuard → safety → plausibility → governance`；三段 `{programCheck, generalizationReview, executionVerification}` 各标 `pass/skipped-degraded/fail`（进 `GateResult.segments`）；**仅显式结构失败才拒**（fail-open），段级结果进 `reason`/`segments`。
2. **双 flag**（R2）：`selectionGates` / `domainGuard`，缺省 false，OFF 态零分支 + golden 字节等价（全门关 = E2 OFF 态，实测逐字相等）。
3. **三门骨架**（§2.1-2.4 + R3/R4/R7）：`floor(S′≥S★−δ)` 结构位——S′ 缺源 ⇒ skip-degraded（**未接 `ProposalScorer`**，R7）；δ = DESIGN 常量标「DESIGN 常量非测量值」（R3）；Eq.17 塑形 `c = w_s·ΔS − w_c·ΔC + w_n·ν`；超带 `ΔC ≤ β0+β1·ΔS` 用 rsi-native 口径（`resolveCostDelta` 优先宿主 `tokens`，缺失退 `attempts`，R4）；β-involved pass 标 `provisional`。
4. **ν/Kstr**（R8）：`Kstr={client_tool,skill,memory,subagent}`；**`cog`→`context-management` ν 恒 0 判例必测**（已测）；`w_s/w_c/w_n` 设计默认（1.0/1.0/1.0）进常量面。
5. **模块限制**（R6）：单候选单 target（类型既有，未新增轮级限制）；`MODULE_SCOPE_WINDOW=1` 进常量面；五模块↔ComponentTag 对照表**未编造**（R6 定「单候选单 target 即为映射」，更细粒度列 E4）。
6. **合流**：`auto_rollback` 互补不重（未改动其接线）；`CrossProjectValidator` **不接线**（R5），`generalizationReview` 以结构位 + degraded 就位。
7. **常量面**（§4）：全集中于 `selection_gates.ts`，与 E2 `STAGNATION_*` 并列不混。
8. **测试**（§7）：见下。

## Test Results（内建质量）

- **仓根** `npx vitest run`：**599 passed（58 文件，0 失败）**（E2 收口基线 565/55 ⇒ **+34 例 / +3 文件**）。
- **`npx tsc --noEmit`**：**rc=0** · **`npm run build`**：**rc=0**。
- **E3 三文件**：`selection_gates`(20) + `noise_floor_calibration`(5) + `rsi_loop_e3_golden`(9) = **34 passed**。
- **全关字节锁**：三 flag 全关 ⇒ `_evolve` 输出剥离 `id`/`createdAt`（数值 6 位）后 **deep-equal E2 golden**（3 条 `tune/medium` 逐字段相等）；`gates[]` 恰为 `["safety","plausibility","governance"]`，三门无 `segments`/`degraded`/`provisional` 键；无 `rejections` 键。
- **门面矩阵**：selectionGates ON ⇒ `[noiseFloor,shaping,cost,safety,plausibility,governance]`（三门 degraded，fail-open，3 条全 validated）；domainGuard ON ⇒ `[domainGuard,safety,plausibility,governance]`（三段全 skipped-degraded）；双开 + leakage ⇒ `leakage → domainGuard → noiseFloor/shaping/cost → safety…`。
- **独立否决（注入判例）**：高 S′ 但 ΔC 越带 ⇒ cost 拒（`score cannot buy cost exemption`）；`c` 过但 `executionVerification=false` ⇒ domainGuard 拒（reason 含 `executionVerification`，其余段 degraded）。
- **ν 判例**：`cog`（→context-management）ν≡0 使 `c≤0` 拒；`mem`（→memory）同参数通过。
- **零新依赖**：`package.json` / `package-lock.json` 无 diff；**E1 两 fixture 与 vendored 锁未触**（`git status` 实证）。

## 语义注记（请 Friday 确认）

1. **`GateName` 增 4 值**：设计 §6.1 仅点名 `"domainGuard"`；本实现另增 `"noiseFloor"/"shaping"/"cost"` 三值，使「三门独立否决」在 `gates[]` 直接可观察（沿 §7「三门独立否决」判据）。若期望折为单门（如 `"selectionGates"` 含三段），为一行改动。
2. **门序中三门落点**：R1 只钉 `leakage → domainGuard → safety`；三门置于 `domainGuard` 与 `safety` 之间（E3 全组前置，R1 子序不破）。
3. **无标定 δ 的行为**：S′ 有源但 δ 未标定时，门按 §2.2 字面「δ 取保守常量但判据标 uncalibrated」**产出判据**（可拒），并标 `degraded:true` + reason `uncalibrated`。若期望「未标定即不得拒（更严 fail-open）」，为一行改动。
4. **`candidateGateInputs` 接线缝**：`ValidateOptions` 增 per-proposal 输入槽（`SelectionGateInput`/`DomainGuardInput`），今日无源 ⇒ 全 degraded；源建成后由调用方喂入即唤醒（未在设计中显式命名，属「门骨架」接线缝）。
5. **塑形/成本门要求 ΔS 与 ΔC 双源**（任一缺 ⇒ degraded）；设计 §2.3 表述为「ΔS 有源时启用」，本实现取更保守的「双源齐备才判」。
6. **rejections 承载面**：由 E2 的「仅 `leakageCritic`」扩为「任一拒收类 flag 开」，全关 ⇒ 逐字等于 E2（`rejections` 键省略）。

## 红线遵守

- **GAI**：门/验证器只读 `EvoProposal` 结构（测试含只读断言），不改写候选内容；
- **不 push / 未 commit**（工作树留待管线）；**E1 两 fixture 未触**；阈值/词表全集中常量面标「保守默认，待数据回填」；零新依赖；未改设计文本。

— Jarvis (CodeAgent) 2026-10-12
