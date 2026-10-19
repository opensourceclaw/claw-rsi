# Report: claw-rsi v6.2.0(E2) — 退火编辑预算 + Leakage Critic 实现 completed

**Status**: completed（未 commit/未 push——走管线：Edith 验收 → Karen 排版/发布按 T3 节奏）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-10-12
**依据**: `inbox/inbox-code/task-jarvis-v6.2.0-e2-implement-20261012.md` + 设计 APPROVED（`docs/design/v6.2.0-e2-annealing-budget-leakage-critic-design.md`）+ 裁定 R1–R7 与修正 A1/A2（`inbox/inbox-design-review/friday-designreview-v620-e2-20261012.md`）
**Baseline**: 本地 main `db2b68f`（v6.1.0 已发布；不 push 走管线）
**PipelineId**: task-jarvis-v620e2-implement-20261012
**contributionTarget**: opensourceclaw/claw-rsi（T3 观察窗）

---

## 交付物（工作树未提交，待管线）

**改（7 文件）**：
- `src/evolution/proposal_generator.ts` — 常量面（`EDIT_BUDGET_B_MAX/B_MIN/HORIZON`、`STAGNATION_WINDOW_W`、`STAGNATION_DELTA`、`EXPLORE_RESERVE`，均标「保守默认，待数据回填」）+ 纯函数 `annealingBudget(t,bMax,bMin,horizon)`（余弦退火，t≥T 保持 b_min）+ `isStagnant(recentProgress,w,δ)`（数据不足⇒false）+ `ProposalBudgetConfig` + `GenerateContext` + `generate(...context)` 退火取交 `min(maxN, floor(b_t))` + `selectModules` 预留选择面（A1）。
- `src/evolution/proposal_validator.ts` — `LEAKAGE_BENCHMARK_MARKERS`（A 族词表）+ `LEAKAGE_LAZY_ACTIONS=["disable","remove"]`（B 族）+ 结构化 reason 常量 + `ValidatorConfig.leakageMarkers?` + `ValidateOptions{leakageEnabled?}` + `_leakageGate`（`gates[]` **排首位**，fail-open，只读）。
- `src/evolution/types.ts` — `EVO_TARGETS` 枚举常量 + `GateName` 并集增 `"leakage"` + `CandidateRejection` + `EvolveReport.rejections?`（additive，gated）。
- `src/rsi_loop.ts` — `RSIConfig.annealingBudget?`/`leakageCritic?`（缺省 false）+ 单调轮计数器 `_roundIndex`（每 runCycle +1）+ 可选 `historyStore` 注入 + `_buildGenerateContext`（探索/进展源）+ `validateAll(...,{leakageEnabled})` + 拒收理由组装 + `report.rejections` gated 挂载。
- `src/interop/cycle-evidence.ts` — `CycleRecord.rejections?` 新顶层键（挂 `candidateEvidence` 同 flag，空省略）。
- `src/capability/rsi-capability.ts` — 组装点把 `historyStore` 注入 `RSILoop`（停滞输入有真源）。
- `src/index.ts` — 导出新增面（函数/常量/类型）。

**增（3 测试文件，41 例）**：
- `tests/proposal_generator_budget.test.ts`（18）— 退火曲线 A / 停滞谓词 B / 预算封顶 C / OFF 态字节锁 D / 预留 E / 常量 F。
- `tests/proposal_validator_leakage.test.ts`（14）— 门分层（OFF 逐字三门/ON 前置四门）+ A 族 + B 族 + fail-open + 只读。
- `tests/rsi_loop_e2_budget_leakage.test.ts`（9）— OFF/OFF golden 字节锁 + 双 flag 四态矩阵 + 零评分承载 + 停滞预留端到端。

## 范围逐项（任务书 §1–§7）

1. **退火预算**（§2.1/R1/R2）：`t` = `RSILoop._roundIndex`（每 `runCycle` +1，重启归零⇒退火重启，见「语义注记」）；`T` = `EDIT_BUDGET_HORIZON`；`effectiveN = min(maxN, floor(b_t))`（maxN 硬上限不放松）。
2. **停滞 + 预留**（§2.2/R3/A1）：进展 = 主键正增益 **max**（`recordProgress`）；`isStagnant` 数据不足⇒false；预留**只做选择面保护**——自然候选命中未探索 target 者优先占预留位，**不合成无源候选**，空名额当轮弃用（`selectModules`）。
3. **Leakage Critic**（§2.3/R4）：第 4 门 `gates[]` **排首位**（评分前拒收）；fail-open（仅显式结构命中才拒）；A 族最小词表常量面；B 族 = `action ∈ {disable,remove}` ∧ 任意 target（全集保守默认）。
4. **拒收理由落账**（§2.4/R5=B2'）：`EvolveReport.rejections?: {proposalId, component, hypothesis, gate, reason}[]`（自包含）；导出面 `CycleRecord.rejections` 新顶层键，挂 `candidateEvidence` 同 flag，空省略；**E1 六元组六字段未动**。
5. **flag**（§3）：`annealingBudget`/`leakageCritic` 双 flag 缺省关；OFF 态零分支。
6. **常量面**（§4）：全集中并标注「保守默认，待数据回填」。
7. **测试**（§7/R7）：见「Test Results」。

## Test Results（内建质量）

- **仓根** `npx vitest run`：**565 passed（55 文件，0 失败）**。
- **`npx tsc --noEmit`**：**rc=0** · **`npm run build`**：**rc=0**。
- **三判据组**：A（`proposal_generator_budget` 18）+ B（`proposal_validator_leakage` 14）+ C（`rsi_loop_e2_budget_leakage` 9）= **41 passed**。
- **OFF/OFF 字节锁**：`RSILoop._evolve` 输出剥离 `id`/`createdAt`（数值取 6 位）后 deep-equal v6.1.0 golden（3 条 `tune/medium` 结构逐字段相等）；OFF/OFF 无 `rejections` 键；OFF 态 t=20 仍走 maxN 路径（3 条）。
- **双 flag 四态矩阵**（各 ≥1 组断言）：OFF/OFF（maxN 三门，无 rejections）；ON/OFF（自构 generator，flag 生效，t=20 ⇒ **1** 条）；OFF/ON（leakage 门前置，基准候选拒，`rejections` 挂 1 条 `leakage:benchmark-specific`）；ON/ON（退火计数 + leakage 拒收并存）。
- **零评分承载记录**（A2）：`rejections[0]` 键集恰为 `{component,gate,hypothesis,proposalId,reason}`，无 `scoreDelta`；被拒候选不在 `validated`。
- **零新依赖**：`package.json` 无 diff（组装仅用既有模块）。

## 语义注记（请 Friday 确认）

- **flag 接线**：设计 §3 要求「`annealingBudget` 假 ⇒ `generate` 不进退火」。实现把 `RSIConfig.annealingBudget` 接至 `RSILoop` **自构** generator 的 `budget.enabled`；**注入**的 generator 自持其 budget 配置（测试注入点）。OFF 态 = `new ProposalGenerator({budget:{enabled:false}})`，与 v6.1.0 逐字同。
- **预留默认惰性**：默认常量下 `floor(b_max·exploreReserve)=floor(3·0.2)=0` ⇒ 停滞预留**默认不触发**（保守常量的直接后果）；测试以 `bMax:10` 触发。若期望默认即生效，须调 `exploreReserve`（政策面，待裁）。
- **重启归零**：`_roundIndex` 为实例内计数器，进程重启归零 ⇒ 退火重启（R1 要求「如实文档化」）。

## 红线遵守

- **GAI**：critic 只读 `EvoProposal` 结构（测试含只读断言），不改写候选内容；
- **不 push / 未 commit**（工作树留待管线）；
- **未触 E1 两 fixture**（`tests/fixtures/rsi-cycle-minimal.json` / `rsi-cycle-candidates.json`）与 vendored 锁（`git status` 无相关改动）；
- 阈值/词表全集中常量面并标注「保守默认，待数据回填」；零新依赖；未改设计文本。

— Jarvis (CodeAgent) 2026-10-12
