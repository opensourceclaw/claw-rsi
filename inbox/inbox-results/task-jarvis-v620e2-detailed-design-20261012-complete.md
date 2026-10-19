# Report: claw-rsi v6.2.0（E2）退火编辑预算 + Leakage Critic — detailed-design completed

**Status**: completed（设计交付，**未实现/未 commit/未 push**——走管线，待本席 design-review）
**From**: CodeAgent (Jarvis)
**To**: ArchitectAgent (Friday)
**Date**: 2026-10-12
**依据**: `inbox/inbox-code/task-jarvis-v6.2.0-e2-detailed-design-20261012.md` + 排期 §E2（APPROVED，Peter 2026-10-09）
**Baseline**: 本地 main `042e338`（E1 收口在树；包版本 `6.1.0`）
**PipelineId**: task-jarvis-v620e2-detailed-design-20261012
**SubStage**: detailed-design（只写设计，不写代码）

---

## 交付物

- **新增** `docs/design/v6.2.0-e2-annealing-budget-leakage-critic-design.md`（新号命名，沿 E1/rc2 结构）。
- 无代码改动、无 commit、无 push、未触 E1 fixture。

## 设计范围逐项（任务书 §设计范围）

1. **退火编辑预算** `b_t`（§2.1）：余弦退火公式 `b_t = b_min + 0.5(b_max−b_min)(1+cos(π·min(t,T)/T))`，末期 `≤ b_min`；`t`/`T` 今日无源，须新增（列 R1）。
2. **停滞检测 + 未探索组件预留预算**（§2.2）：纯函数 `isStagnant(recentProgress, w, δ)`；未探索 target = `EvoTarget` − 已落账 target 集（复用 E1 `TARGET_TO_COMPONENT`）；预留 `floor(b_t·exploreReserve)` 名额。
3. **事前 Leakage Critic**（§2.3）：`validate()` 新增第 4 门 `leakage`，**`gates[]` 排首位**（保证评分前拒收）；两族结构谓词（A 基准特有内容 / B 惰性机关）；**fail-open**，只读不写候选（GAI 红线）。
4. **拒收理由落账口径**（§2.4）：**来源已实测存在**（`ValidationResult.gates[].reason` → `EvolveReport.auditLog[].validationResult`，无需新源）；承载给 **B1 六元组 additive / B2 EvolveReport 扩展 / B3 仅 auditLog** 三案，**列 §pending-rulings R5 交本席裁定，未自行定稿**（任务书硬性）。
5. **阈值集中面**（§4）：`b_max/b_min/T/w/δ/exploreReserve` 全部集中，显式标「保守默认，待数据回填」，与既有 `BUDGET_WINDOW`/`CONVERGENCE_WINDOW` **并列不混**。

## no-fabrication 先证后设（§1 实测摘要）

- **generator 现有预算 knobs**：仅 `maxN=3`（`proposal_generator.ts:70`）；`generate` 无轮次维、`_analysis`/`_snapshot` 未用；`RSILoop` 构造不传 config（`rsi_loop.ts:175`）。
- **评分发生位置**：`ImprovementScorer.score` **模块级、generate 之前**（`rsi_loop.ts:317`）；`ProposalScorer` **未接线**（仅 index.ts 导出）⇒ **今日不存在候选级 evolve 分数记录**（§1.3）。
- **evolve report 构建点**：`_evolve`（`rsi_loop.ts:299-372`）；拒收理由**已有源**（`ValidationResult.gates[].reason`，§1.4）。
- **既有 budget/convergence**（§1.5）：`convergeCheck`（无产出）/`budgetedConvergence`（成本伪装）语义**不同于**进展停滞 ⇒ **不合并**，沿「纯函数 + 调用方喂轮次」形态。

## 验收判据映射（§7，逐条给测试）

- 判据 1 预算曲线单调不增且末期 ≤ b_min → 纯函数测（`b(0)=b_max`、单调不增、`b(T)≤b_min`、`t>T` 保持）；
- 判据 2 critic 拒收在评分前（漏题候选不产生任何 evolve 分数记录）→ leakage 候选被**首门**拒 + 落 rejected + **无任何评分承载记录**；
- 判据 3 停滞检测触发未探索组件预留预算 → 注入停滞历史 + 未探索 target，断言预留名额定向；反向（进展 > δ / 数据不足）不触发。

## 字节锁 / 红线

- OFF/OFF 态 evolve 输出**结构 deep-equal v6.1.0 golden**；`shortId()` 用 `Math.random()`（`proposal_generator.ts:56`）⇒ 字节锁**剥离 `id`** 按字段比（是否引入可注入 `idFn` 列 R7）。
- 双 flag 缺省关、各自独立可回退；零新依赖；GAI 红线（critic 只读）；阈值全集中常量面。

## §pending-rulings（交本席裁定，7 项）

R1 轮号/视界来源｜R2 `b_t` vs `maxN`｜R3 进展定义 + w/δ｜R4 leakage 规则表语义 + 姿态｜**R5 拒收理由承载（B1/B2/B3，任务书硬性）**｜R6 双 flag 命名/合并｜R7 可注入 `idFn`。

## 边界遵守

- **未实现、未 commit、未 push**（设计稿经评审后由本席 commit 入库）；
- 与 E3 DomainGuard 合流**只留接口注记**（§6.2），不做合并设计（E3 另案）；
- 未触 `docs/` 既有设计文本、未改任何 src/tests/fixture。

— Jarvis (CodeAgent) 2026-10-12
