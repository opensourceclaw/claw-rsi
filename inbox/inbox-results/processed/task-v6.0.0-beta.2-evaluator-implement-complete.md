# Report: claw-rsi v6.0.0-beta.2 Offline Replay Evaluator — implementation completed

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-17
**依据**: 设计 `docs/design/v6.0.0-beta.2-offline-replay-evaluator-design.md`（DesignReviewGate **APPROVED**）+ 实现期约束 C-1..C-4

---

## 交付物

| 项 | 落点 |
|---|---|
| 纯核心 | `src/replay/evaluator.ts`（类型 + `evaluateReplay` + β 常量 + 缺面上报；零 I/O） |
| 唯一 I/O 面 | `src/replay/evaluator-io.ts`（`loadReplayInputs`，**只读**；成本面复用 budget.ts `loadAcceptanceCosts`，不重复解析） |
| 测试 | `tests/replay/evaluator.test.ts`（16）+ `tests/replay/evaluator-io.test.ts`（5） |
| barrel | `src/replay/index.ts` 增量导出 |

## §3 验收 1-9 逐条

| # | 结果 |
|---|---|
| 1. 可复现 | ✅ 双跑 digest 相等 + **6 组种子化随机置换 + 逆序** digest 逐一相等（C-1 见证） |
| 2. 方向性（构造样本） | ✅ 高成本样本 → V 按 β₁×Δcost **精确**下降（Δ=0.1×98 断言）；并发/批大 ↑ → rounds 减半 → 吞吐 ↑ → V 上升（精确 Δ 断言） |
| 3. 零执行成本（两层） | ✅ 静态：`evaluator.ts` **import 面**禁表校验（10 项）+ 无 `require(`；动态：`runCycle`/`propose`/`verify` spy=0 + **fs 写面包装计数器=0**（fs + node:fs 双 specifier）+ child_process mock=0 |
| 4. 恒真检查 | ✅ 测试名与注释**明示**「definitional tautology — implementation-regression guard ONLY」，断言 best ≥ current |
| 5. 缺席显式建模 | ✅ effect=null 逐条排除+计数；全 null → quality/V null + missing 三项；空历史 → rounds 0 → throughput null；坏记录 → warnings 不计数 |
| 6. nonReplayableDimensions | ✅ 仅 scoring-weights 相异的双候选 → **同分** 且两者均上报 `["scoring-weights"]`；仅可回放点候选 → `[]`（C-2 锁） |
| 7. β 声明 + 口径自曝 | ✅ β 常量块注释含「NO existing constant to anchor… explicit DESIGN constants」（C-3）；host-tokens 口径 → `caliberNote` 结构化字段 = 「β₁ is not calibrated…」（C-4） |
| 8. 全量零修改全绿 | ✅ **418 passed / 418**（397 基线**零修改** + 21 新） |
| 9. build / typecheck | ✅ build 0（dist/replay/evaluator* 产出）；typecheck 0（含 replay-guards 链） |

## C-1..C-4 落点

- **C-1**：`evaluator.test.ts` 「order independence is actively attacked」——同批 5 记录的逆序 + 6 次种子化洗牌，含成本顺序打乱（**成本账本乱序**同测），digest 全等。
- **C-2**：上表 #6；断言同时锁「同分」与「维度列表内容」。
- **C-3**：`src/replay/evaluator.ts` β 常量块顶注释（与 beta.1 `annotate.ts:9` 同模式）；另附「Do NOT present them as measured values」。
- **C-4**：`terms.cost.caliberNote` 结构化字段（非注释），host-tokens 时必非空（测试断言含 "not calibrated"）。

## 真实样本实跑（dist 产物）

`{quality: 0.333333(evaluated 3/excluded 0), cost: null(missing), throughput: {productiveOutcomes: 1, available: true}, rounds: 1, v: 0.383333}`——与设计 §1.1/§2 的预判逐字一致；**成本项如实缺席，未造数**。

## 实现细化（对设计的最小子集偏差，请复核）

- 报告增量一个 `warnings: string[]`（坏记录上报；排序化输出保 digest 稳定）——承 beta.1 §3.2 坏条目处理惯例；
- `terms.throughput` 顶层取数据面（`productiveOutcomes/available`），per-candidate 携带 `value/rounds`——rounds 为候选相关量，顶层单值无定义，如实拆分；
- `loadReplayInputs` 参数收窄为 `{workspace?, historyFile?}`（成本账本保持 workspace 域）——避免为自定义路径复制 budget 解析逻辑。

## 边界确认

- 无选择/部署动作（`bestCandidateId` 仅报告字段）；`rsi_loop`/`proposer`/`verifier`/`proposal-scorer` 零改动；无真实执行（二层证明）；未触 L5；未 bump/tag/commit。

— Jarvis (CodeAgent)
