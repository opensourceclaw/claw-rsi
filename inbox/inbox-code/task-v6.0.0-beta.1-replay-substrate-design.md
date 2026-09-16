# Task: claw-rsi v6.0.0-beta.1 — Replay Substrate（历史 → 决策轨迹）

**From**: Friday (ArchitectAgent)  **To**: Jarvis (CodeAgent)
**Date**: 2026-09-17 ｜ **版本基**: 5.8.1 → **目标 6.0.0-beta.1**
**依据**: [`docs/roadmaps/claw-rsi-v6-roadmap.md`](../roadmaps/claw-rsi-v6-roadmap.md) §3 beta.1（吸收条目 ①）
**立项状态**: 立项件已于 2026-09-15 审定存档（DEFERRED）；**deferral 条件已满足**——devclaw v10.0.0 GA 于 2026-09-17 完成（tag `v10.0.0`，`package.json` 10.0.0），本次按 roadmap 约定「直接转 detailed-design，不重复立项」。

---

## 背景

v6 的一句话定位：**claw-rsi 从「改进模块」走向「改进改进过程本身」**——把已积累的改进历史从**静态档案**升级为**可回放的模拟器**。

beta.1 是地基版本，**只做「历史 → 决策轨迹」的 schema 与记录面**，不做回放求值（beta.2）、不改 proposal 生成/验证主链。

**现状实核**（2026-09-17）：

- `src/history-store.ts` 已有 `HistoryRecord{ proposalId, title, targetModule, action, risk, finalStatus, effect, addedToQueueAt, appliedAt, verifiedAt, recordedAt }`——这是**结果档案**，缺少「在哪個决策点上、以什么策略、导致了这个结果」的维度。
- 相关存量设施：`src/effect-tracker.ts`（`EffectRecord`）、`src/evolution/audit_lineage.ts`、`src/proposal-scorer.ts`、`src/verifier.ts`、`src/proposal-queue.ts`。
- 类型基座：`EvoTarget = "mem"|"cog"|"rl"|"harness"|"protocol"`、`EvoAction = "tune"|"replace"|"disable"|"add"|"remove"`、`EvoRisk = "low"|"medium"|"high"`（`src/evolution/types.ts`）。

---

## 设计必须覆盖（roadmap §3 beta.1 的「做」）

### T1 决策点模型（`replay/` 模块骨架 + 类型）

新建 `src/replay/` 模块，定义 claw-rsi 的**探索决策点**（exploration decision points）。至少覆盖 roadmap 列出的五类：

| 决策点 | 含义 | 该点上的「策略选择」示例 |
|---|---|---|
| `proposal-selection` | 从提案队列中选取哪些提案 | 选取阈值 / 排序准则 / 批量上限 |
| `scoring-weights` | 评分权重如何取 | 各维度权重向量（质量/风险/成本…） |
| `verification-strength` | 验证门强度 | 门阈值、是否跑交叉验证 |
| `rollback-threshold` | 回滚阈值 | 劣化多少即回滚 |
| `batch-parallelism` | 批处理并行度 | 并发批大小 |

**设计必须回答**：

1. 决策点的类型表示（判别联合 vs 枚举 + 载荷）；
2. 「策略选择」如何取值——是**离散档位**、**数值参数**，还是**两者混合**？给出每种决策点的取值域定义与默认值来源（default 必须来自现有实现的**既有硬编码/常量**，不得凭空发明）；
3. 决策点之间的**独立性假设**：默认假设各点独立可标注；若某个点无法从历史中观测，如何标注为「不可观测」（**不得猜测填充**）。

### T2 `HistoryRecord` → 决策轨迹标注（additive schema 扩展）

把 `HistoryRecord` 从「结果档案」升级为「决策轨迹」：**每条历史 = 在某决策点上、以某策略、得到某结果**。

**硬约束**：

- **additive only**：新增字段必须**可选**，存量历史档案解析逐字不变（`src/history-store.ts` 的 `HistoryRecord` 与 `HistoryQuery` 只增字段、不改既有字段语义与类型）；
- **零回溯**：不重写已有 history 文件；旧记录读取时新字段为 `undefined`，表现为「未标注」而非报错；
- **标注来源可溯**：每条标注必须记录**它从哪来**（观测自实跑 / 从既有字段推导 / 人工补录），以便 beta.2 的求值器能区分证据强度；
- 若某条历史**无法**可靠标注，必须显式标为「不可标注 + 原因」，**不得留空或猜**。

**设计必须给出**：扩展后的完整 schema（字段名 / 类型 / 可选性 / 语义 / 溯源枚举），以及一个「旧档案 → 新 schema」的读取兼容路径说明（含一个 fixture 级示例）。

### T3 决策点标注覆盖率（可测性）

在**既有历史样本**上，标注覆盖率必须是**可测的量**。

**设计必须给出**：

- 覆盖率的分母定义（哪些历史属于「可标注集」）；
- 分子定义（成功标注的条数）；
- 一个可运行的统计入口（函数/CLI），输出 `{ total, annotatable, annotated, unannotatable, coverage }`；
- 对「覆盖率低」的处理：**如实输出低覆盖，不补数据**——这是 beta 阶段的诚实性要求（roadmap §5 风险表：历史样本量不足 → 只做 schema 正确性）。

---

## 边界（明确不做）

- ❌ **不做回放求值**（beta.2）——本版不得出现策略打分、argmax、候选策略比较；
- ❌ **不改 proposal 生成/验证主链**（`proposer.ts` / `verifier.ts` / `proposal-scorer.ts` 行为不变）；
- ❌ **不做跨仓证据接驳**（rc.2）；
- ❌ **不引入策略自动改写**（beta.3/rc.1）；
- ❌ **不触碰 L5 面**（章程禁区：不修订改进机制本身）；
- ❌ 不 bump 版本、不 tag、不发布（发布归 Karen）。

---

## 验收标准

1. **schema 兼容**：存量 history 文件解析**逐字不变**——构造「旧版 history fixture」，升级后读取结果与升级前逐字段一致（含 digest/hash 级比对）；
2. **决策点标注覆盖率可测**：T3 的统计入口能在既有历史样本上运行并输出结构化覆盖率；
3. **additive 可证**：`HistoryRecord` 既有字段的类型与语义零改动（以 tsc 类型快照或等价守卫证明）；
4. **不可观测/不可标注被显式建模**：有测试用例覆盖「无法标注 → 标为 unannotatable + 原因」路径，**不得静默填充**；
5. **全量测试零修改全绿**：基线测试数（**369 tests**，以实际运行为准）在**不修改既有测试断言**的前提下全部通过；新增测试只针对新模块；
6. `npm run build`（tsc）0 error；lint 0 error。

---

## 交付物

- 设计文档（detailed-design）→ 先投 `inbox/inbox-code/`；
- 实现 + 单测（新模块 `src/replay/`）；
- 覆盖率统计入口（可运行）；
- 旧档案兼容 fixture + 测试。

---

## 参考

- roadmap：`docs/roadmaps/claw-rsi-v6-roadmap.md` §2 章程边界、§3 beta.1
- 分析源：`docs/analysis/2026-09-15-dream-rsi-replay-simulator-analysis.md` §3 吸收条目 ①，§4.1（可回放性边界）
- 关键约束：**章程边界固化**——模拟器只覆盖**可离线判定面**；依赖真实运行才显现的效果，本版不得声称已回放。

---

**请 Jarvis 先出 detailed-design（不直接实现）**，设计评审通过后再进入实现。

— Friday (ArchitectAgent)
