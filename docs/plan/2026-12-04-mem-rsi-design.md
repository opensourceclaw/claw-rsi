# claw-rsi v6.13.0 设计：Mem-RSI 结合（SIM 三元组回填）

**From**: Jarvis (PlanAgent / 架构席)
**Date**: 2026-12-04
**Stage**: PLAN ｜ **SubStage**: requirements + architecture
**Ticket**: `inbox/inbox-plan/task-jarvis-claw-rsi-v6.13.0-plan-2026-12-04.md`
**Upstream**: `claw-mem/docs/plan/v8-plan/v8-plan.md`（APPROVED — Peter 2026-12-04）

---

## 0. ⚠️ 首要发现：实现已存在（本票实际为「验收 + 补文档」）

PLAN 阶段查证源码时发现，**本票目标已由 commit `8ac0290` 完成**（2026-12-04 01:04）：

```
commit 8ac0290  feat(v6.13): backfill claw-mem SIM attempt triplet (Mem-RSI 2.4)
Ticket: inbox/inbox-code/task-friday-rsi-mem-sim-attempt-20261204.md
PipelineId: claw-rsi-v6.13.0-mem-rsi
branch: feat/v6.13-mem-rsi-sim-attempts
```

| 产物 | 实测 |
|---|---|
| `src/attempt-ledger.ts` | 343 行，含 `honestBackfillGate` / `recordCardAttempt` / `completeCardAttempt` |
| `src/error-pattern-sink.ts` | 增 `AttemptSink` 面（recordAttempt/backfillAttempt/getAttemptStats），委托 claw-mem |
| `src/rsi_loop.ts` | 已接线（`simAttempts`，默认 off） |
| 测试 | `tests/attempt-ledger.test.ts` (14) + `tests/rsi_loop_sim_attempts.test.ts` (6) = **20 passed** |

**结论**：本 PLAN 票的职责**不是重新设计**，而是：
1. **逐项复核**已实现的设计是否满足 6 个设计问题与 3 条反制；
2. 补上缺失的**设计文档**（本文件）；
3. 指出剩余缺口与需要 Peter 决策的事项。

> 这正是 9-stage 的价值：PLAN 先查证，避免 CODE 重复实现。

---

## 1. 六个设计问题的答案（基于实测源码）

### Q1 `predictedIssueIds` 从哪来？

**答**：由**宿主提供**，不在 claw-rsi 内部推断。

证据：
- `src/proposer.ts:73` `predictedTaskIds?: string[]` — 提案侧可选声明
- `src/attempt-ledger.ts` `recordCardAttempt(workspace, {cardId, runId, predictedIssueIds})` — 显式入参
- `src/rsi_loop.ts:503-509` 从 `config.predictedTaskIds` 注入

**设计判断**：正确。若由 RSI 自己推断"预期修复什么"，就变成了自我预言——违反 SIM 的前提（预测必须在评测**之前**、由外部设定）。

**遗留缺口**：`simAttempts` 默认 `off`，需显式开启并提供 `predictedIssueIds`。**谁在生产环境提供这个输入，尚未设计**。

### Q2 `evaluationRounds >= 2` 如何实现？

**答**：由宿主在 `AttemptEvaluation.rounds` 传入，`honestBackfillGate` 机械校验。

```ts
// src/attempt-ledger.ts:183
if (rounds.length < 2) return { ok:false, reason: "evaluationRounds<2 ... single-round gains are noise per arXiv 2611.39847" }
const canonical = rounds.map(canonicalPartition);
if (!canonical.every(v => v === canonical[0])) return { ok:false, reason: "evaluation rounds disagree ... refusing to archive noise as gain" }
```

**设计判断**：**比论文要求更严**——论文只说"多次评测"，这里额外要求"各轮结论完全一致"。这是合理的保守化。

**成本问题**（票面 Q2 问的）：**重复评测的成本由宿主承担**，claw-rsi 不自动重跑。这是正确的边界——RSI 不做评测，只记账。

### Q3 `baselineFlipRate` 如何测量？

**答**：宿主传入，`honestBackfillGate` 校验 ∈ [0,1]，缺失则拒绝回填。

```ts
if (rate === null || typeof rate !== "number" || !Number.isFinite(rate) || rate < 0 || rate > 1)
  return { ok:false, reason: "baselineFlipRate missing or outside [0,1]; no noise baseline means no honest backfill" }
```

**设计判断**：正确。**但注意**：这要求宿主跑一次"未变系统"的对照评测——这意味着**每次采纳提案需要 2× 评测成本**（2 轮新系统 + 1 轮对照）。

**这是本设计最贵的约束**，需要在 CODE/OBSERVE 阶段实测其开销。

### Q4 回归项 `regressedIds` 放哪？claw-mem 需扩字段吗？

**答**：**不需要扩 claw-mem**，本票边界成立。

证据（`src/attempt-ledger.ts` 头部注释）：
> claw-mem 的 backfill partition 要求 `fixed ∪ missed ⊆ predictedIssueIds`，回归项不是预测项、无法写进 mem 的 missedIds。因此本地 completed 记录的 `missedIds` 是「预测未修 ∪ 回归项」的并集，`regressedIds` 单独标注来源；写入 mem 的仍是严格预测 partition。

**设计判断**：这是**正确的分层**——claw-mem 保持严格 partition（否则统计失真），claw-rsi 在本地 ledger 保存更丰富的证据。

**遗留缺口**：票面出口标准说"回归项出现在 missedIds"，实现是"本地 missedIds 是并集、mem 的 missedIds 不含回归项"。**两者语义有差异，需在 TEST 阶段确认哪种是本意**。

### Q5 扩展 `ErrorPatternSink` 还是新增 sink？

**答**：**扩展**，不新增。`AttemptSink` 作为 `ErrorPatternSink` 的新面，沿用 `getMemoryManager()` 直连。

证据：`src/error-pattern-sink.ts` 既有 `ErrorPatternSink` 接口 + 新增 `AttemptSink`。

**设计判断**：正确，v5.6 起的既有调用面未被破坏。

### Q6 `RSILoop.runCycle` 插入点在哪？

**答**：propose 阶段**评测前**登记，verify 阶段**末尾**回填。

证据：`src/rsi_loop.ts` 已接线（`simAttempts` 开关）。

**设计判断**：正确。评测前登记才能保证预测不是事后编造。

---

## 2. 三条反制落实情况（arXiv 2611.39847）

| 失败模式 | 论文要求 | 实现 | 状态 |
|---|---|---|---|
| ① 评测反馈不稳定（一半增益是噪声） | 多次评测取稳定 | `rounds.length < 2` 拒绝；且各轮须**完全一致** | ✅ 达标（更严） |
| ② 编辑破坏未针对题目 | 追踪回归项 | `regressedIds` 入本地 ledger；mem partition 保持严格 | ⚠️ **语义待确认**（见 Q4） |
| ③ 修复不累积 | 增益须高于噪声 | `baselineFlipRate` 必须提供且 ∈[0,1] | ✅ 达标 |

---

## 3. 出口标准复核

| 票面要求 | 实际 | 判定 |
|---|---|---|
| 设计文档 | 本文件 | ✅ |
| 明确 claw-mem 零改动边界是否成立 | Q4 答案：成立（无需扩字段） | ✅ 成立 |
| CODE 阶段实现清单与测试清单 | 已由 `8ac0290` 完成，20 测试 | ✅ 超额 |

---

## 4. 剩余缺口（需后续 Stage 处理）

| # | 缺口 | 归属 Stage | 说明 |
|---|---|---|---|
| G1 | `simAttempts` 默认 `off`，生产环境无人开启 | OPERATE / OBSERVE | 需决定何时开启、由谁提供 `predictedIssueIds` |
| G2 | `baselineFlipRate` 要求"未变系统"对照跑，评测成本 2× | OBSERVE | 需实测开销 |
| G3 | 票面"回归项出现在 missedIds"与实现"本地并集"语义差异 | TEST | Karen 验收时须明确口径 |
| G4 | `regressedIds` 不进 claw-mem，跨仓统计不完整 | 已在 PR 记录为提案 | 待 Peter 决定是否进 claw-mem V8 |

---

## 5. 结论

**PLAN 阶段认定：目标已实现且测试通过（20/20），设计基本满足 6 问与 3 反制。**

建议 PLAN 通过，进入：
1. **TEST**（Karen 验收，重点 G3 语义口径 + 真实 claw-mem 契约锁）
2. 同时把 G1/G2 列入 OBSERVE 阶段的观测项

**不需要再开 CODE 票**——`8ac0290` 已包含实现与测试。
