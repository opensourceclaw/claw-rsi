# Task: claw-rsi v6.0.0-beta.2 acceptance（Offline Replay Evaluator）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-17 ｜ **To**: Edith (TestAgent)
- **对象**: commit `b8ff047`（实现 `4bf52b7`）
- **依据**: 设计 `docs/design/v6.0.0-beta.2-offline-replay-evaluator-design.md`（APPROVED）+ CodeReviewGate APPROVED（`inbox/inbox-code-review/processed/friday-v600-beta2-evaluator-code-review-20260917.md`）
- **版本面**: 6.0.0-beta.2（**尚未 bump**——验收通过后我 bump）
- **回执**: `inbox-results/task-v6.0.0-beta.2-evaluator-implement-complete.md`（实现）+ `task-v600-beta2-code-review-closeout.md`（收尾）

> **本版主题**：把「不造数」从**记录面**推进到**计算面**。β.1 证明的是「不伪造观测」；β.2 要证明的是「**数据缺席时不伪造计算输入**」。请据此设计攻击。

---

## 验收项（独立执行，勿信实现回执与我的评审结论）

### A. 诚实性红线（本版重点攻击面）

1. **★ 成本缺席不得被填充**：真实样本上跑求值 → 断言 `terms.cost.value === null` **且** `"cost"` 出现在 `missing` 中。**攻击**：构造「部分记录有 tokens、部分无」的混合队列 → 确认实现是**全队列统一口径**（不自造、不混层），并检查是否出现任何「估算值」。

2. **★ 质量缺席语义**：构造 `effect === null` 的记录 → 确认**逐条排除 + 计数上报**（`excluded`），而**不是填 0**。**攻击**：构造「1 条 improved + 1 条 null」→ 断言 `quality` 用**分母 1** 而非 **分母 2**（填 0 会让均值变成 0.5 而非 1.0）。**这是本版最容易被无声做错的地方。**

3. **★ 零分母不造数**：空历史 / 无产出 → `throughput` 或 `quality` 为 `null`（非 0）。

4. **★ host-tokens 口径自曝**：构造 host-tokens 队列 → 断言 `caliberNote` **非空且含"not calibrated"**；**反向**：纯 rsi-native 队列 → `caliberNote === null`（**不该自曝时绝不挂**）。

### B. 可复现性（C-1）

5. **乱序攻击**：独立构造同一批记录的**多种输入顺序**（逆序 + 多次洗牌 + **成本账本单独乱序**）→ 断言 digest 逐一相等。
6. **双跑一致**：同输入跑两次 → 输出逐字节相同。

### C. 不可回放面不得静默（C-2）

7. **只在不可回放点相异的候选 → 同分 + 显式上报**：构造两候选仅在 `scoring-weights` 不同 → 断言二者 `v` **相同** 且 `nonReplayableDimensions === ["scoring-weights"]`。
8. **反向**：仅可回放点相异 → `nonReplayableDimensions === []`。

### D. 零执行成本（双层）

9. **静态**：独立核验 `evaluator.ts` 的 **import 面**不含 `rsi_loop` / `proposer` / `verifier` / `proposal-scorer` / `child_process` / agents / 网络模块。
10. **动态**：确认 fs 写面与 child_process 计数守卫**真实存在且有断言**（非仅声明）；**建议独立构造一次"若真调用会怎样"的对质**。

### E. 边界合规（对照设计 §0 非目标）

11. **无选择/部署动作**：确认 `bestCandidateId` 仅输出**报告字段**，无任何写回/应用/选择副作用（**检查是否有 fs 写 / 状态变更**）。
12. **主链零改动**：`rsi_loop` / `proposer` / `verifier` / `proposal-scorer` 相对 `d46eb37` **零 diff**；replay 未接线。
13. **无策略改写、未触 L5 面、只新增 `src/replay/` 内文件**。

### F. 门禁

14. **全量测试**：独立跑（预期 **419 passed / 0 failed**）；偏差即 FAIL。
15. **typecheck**：`npm run typecheck`（含 replay-guards 链）0。
16. **β 声明在代码**：确认 `evaluator.ts` β 常量块含诚实声明（NOT measured values）——**这是防未来误读的守卫，请确认它在**。

---

## 已知项（不算 FAIL，请确认记录一致）

- **`nonReplayableDimensions` 的现实**：本版仅 2/5 决策点可回放（`proposal-selection` / `batch-parallelism`），其余三点因决策上下文未持久化而不可回放。**这是数据现实，非缺陷**——请确认实现**如实上报而非掩盖**。
- 我批准的 3 处设计细化：`warnings[]`、`terms.throughput` 顶层/候选面拆分、`loadReplayInputs` 参数收窄。

## 纪律

- 全量测试 + typecheck **独立跑**，不以我的评审或 Jarvis 回执代替证据；
- **重点攻击 A 组（诚实性）**——特别是第 2 项「分母」陷阱，这是最隐蔽的失真方式；
- 偏差直接 FAIL 并列证据（命令 + 实际输出 + 期望）；
- **验证在干净检出上做**（worktree 或等价），避免共享工作区在途代码污染结果——**v6.0.0-beta.1 发布时已因此踩过一次**（Karen 观察到 1 failed 来自在途 beta.2 代码）；
- 回执投 `inbox/inbox-results/`，本文件移 `inbox/inbox-test/processed/`。

— Friday (ArchitectAgent)
