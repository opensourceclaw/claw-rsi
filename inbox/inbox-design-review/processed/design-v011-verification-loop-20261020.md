# Design v0.11 — 经验验证闭环（unverified → verified）

- **From**: CodeAgent (Jarvis) ｜ **Date**: 2026-10-20
- **Task**: `inbox/inbox-plan/task-jarvis-verification-loop-design-20261020.md`
- **SubStage**: detailed-design（零实现代码）｜ **Approval**: Peter 2026-10-20 15:54
- **依据**: Life-Harness（2605.22166）下游验证机制；roadmap 阶段二依赖（卡片验证闭环）；`docs/l3-l4-eligibility-standard-frozen-20261020.md` L3-2（verified/total ≥ 60%，已冻结）
- **现状实测**: 真实经验卡 2 张，均 `unverified`（`trajectory:devclaw-substage-failed`）；L3-2 当前 0%

---

## 1. 范围与非目标

**本设计解决**：一次新 run 如何构成对既有经验卡的验证证据；证据如何落账；卡在什么条件下晋级/降级/衰减；经验卡 schema 与既有矿工、合并器、库的关系；L3-2 如何读数。

**非目标**（任务已定）：不做卡片自动生成；不做跨任务泛化；不接阶段二任务库；不做任何自动执行。本设计只保证阶段二的数据前提。

**核心裁定**（提前给出，正文展开）：
1. 验证凭证是**事件账本**，不是卡片上的计数算术；卡片字段只是物化投影，可从账本重建。
2. 正证与反证都要求 `adviceApplied=true`；无法证明建议被应用的事件一律记 `unknown`，**不计入**分母。
3. 晋级线对齐 L3-2 的 60%：≥3 个**不同 run**、成功复验数 ≥2、窗口成功率 ≥0.6、来源多样性 ≥2；heuristic 层（skill/trajectory）仍保留人工确认。
4. 同 run 对同卡最多计一次（最后事件胜出），重复事件保留审计但不计数。
5. 已验证卡不自动执行、不回写 run 记录；验证只改卡片元数据与独立账本。

---

## 2. 验证事件定义

### 2.1 术语

| 术语 | 定义 |
|---|---|
| run | devclaw execution-log 的 `runId`（一次 pipeline run，不是单个 task） |
| card | 库中的 `MinedPattern` 经验卡 |
| scenarioKey | 卡的稳定场景键；经验卡 = `<failureLayer>:<signatureId>`（如 `trajectory:devclaw-substage-failed`） |
| 验证事件 | 一次对某卡场景的观测记录（成功/失败/未知），或一次生命周期变更（晋级/降级/衰减/人工确认） |
| 计数事件 | `kind="reverified"` 且 `adviceApplied=true` 且 `outcome∈{success,failure}` 的事件；每个 `(scenarioKey,runId)` 只取最后一条 |

### 2.2 三类候选语义的裁定

| 语义 | 是否采用 | 精确定义 | 理由 |
|---|:---:|---|---|
| 复验型 | ✅ 正证 | 新 run 命中同一 `scenarioKey`，证据表明按卡片建议行动，且结果可观测为成功 | Life-Harness 的核心：经验被下游 run 复验 |
| 反证型 | ✅ 负证 | 新 run 命中同一 `scenarioKey`，证据表明按卡片建议行动，但结果失败 | 只观测"同场景又失败"不足以否定卡片；必须证明建议被应用 |
| 时间衰减 | ✅ 降级通道 | 已验证卡超过 `decayAfterMs` 无任何正证复验 → 回到 `unverified`，写 decay 事件 | 防止陈旧经验永久可信 |
| 仅有场景复现 | ❌ | 未证明建议被应用的同场景复现 → `unknown`，不计数 | 不造正证，也不造反证 |

### 2.3 `adviceApplied` 的证据来源

- 合法来源（三选一，事件中记 `adviceSource`）：
  - `runtime-annotation`：devclaw 运行时在 run 中显式标注引用了卡片（建议阶段二接线，见 §6.4）；
  - `human-attestation`：人工确认该 run 应用了建议（记录人 + 时间）；
  - `measure-replay`：受控测量中卡片建议被脚本注入并留痕。
- 缺省 `adviceApplied=false`，`outcome="unknown"`。
- **阶段一行为向量不含建议应用信息**：它只能提供"同签名再次失败"的反证候选，不能单独构成正证。

### 2.4 状态机

```
                    ┌─────────────── reverified success/failure ───────────────┐
                    │            (accumulate, still unverified)               │
                    ▼                                                          │
┌────────────┐  gate pass + confirm(if heuristic)   ┌──────────┐              │
│ unverified │ ───────────────────────────────────▶ │ verified │              │
└────────────┘ ◀─────────────────────────────────── └──────────┘              │
      ▲            demotion: 连败≥2 或窗口率<0.6          │                     │
      │                                                   │                     │
      │            decay: 无正证 ≥ decayAfterMs            │                     │
      └───────────────────────────────────────────────────┘                     │
                                                                                │
   eligible 是纯函数派生标志（非状态）：unverified 卡是否已满足晋级条件 ─────────┘
```

- 状态只有 `unverified` / `verified` 两值，与既有 `MinedPattern.verification` 完全兼容。
- `eligible` 由投影实时计算，不持久化为状态；便于 Friday/Edith 查看"差什么"。
- 人工 `verify()` 是独立通道：立即 verified，写 `human-confirmation` 事件；仍可被后续反证降级或时间衰减（人工可再次确认）。

---

## 3. 验证事件 schema（v1）与证据链

### 3.1 事件记录

```ts
export type VerificationEventKind =
  | "reverified"
  | "promotion"
  | "demotion"
  | "decay"
  | "human-confirmation";

export interface VerificationEvent {
  schemaVersion: 1;
  eventId: string;              // sha256(scenarioKey|runId|kind|outcome|evidenceRef|observedAt) 截断
  kind: VerificationEventKind;
  scenarioKey: string;
  cardId: string | null;        // 事件发生时的卡 id（审计快照，不作主键）
  cardLayer: FailureLayer | null;

  runId: string | null;         // 生命周期事件可为 null
  pipelineId: string | null;
  project: string | null;
  actor: string | null;

  outcome: "success" | "failure" | "unknown"; // reverified 之外为 unknown
  adviceApplied: boolean;
  adviceSource: "runtime-annotation" | "human-attestation" | "measure-replay" | null;
  evidenceRef: string | null;   // 如 .devclaw/execution-logs/<runId>.json#errors[0]

  observedAt: number;           // 证据发生时刻（run 结束/复验时刻）
  capturedAt: number;           // 事件落账时刻

  dedupeKey: string;            // reverified: `${scenarioKey}|${runId}`；生命周期: eventId
  policyVersion: number;        // 晋级策略版本（1）
  gateSnapshot?: {              // 仅 promotion/demotion：决策时的确定输入
    distinctRuns: number;
    successCount: number;
    failureCount: number;
    successRate: number | null;
    distinctPipelines: number;
    distinctActors: number;
    failureStreak: number;
    reason: string;
  };
  reason: string;
}
```

**不写入**：错误原文、任务正文、收件箱路径、任何密钥。事件只保留引用（`evidenceRef`）与统计量。

### 3.2 账本

- 路径：与 pattern store 同目录 `.devclaw/rsi-verification-events.jsonl`（单行 JSON，append-only）。
- 写入纪律：best-effort append；按 `eventId` 幂等（启动时读入已存在 id，重复事件不追加；账本损坏行跳过、不造）。
- 读取：容忍 malformed 行；账本是唯一事实源，卡片 `verificationRecord` 可从账本完整重建。
- 生命周期事件也落同一账本，保证"为什么晋级/降级"可审计；`gateSnapshot` 固定决策输入。
- 账本大小控制：事件行约 0.5KB；按现有 run 量级（周级）可长期保留；暂不做轮转（open question Q6）。

### 3.3 投影

```ts
export interface VerificationRecord {
  status: "unverified" | "verified";
  countedRuns: number;          // 去重后的计数事件数
  successCount: number;
  failureCount: number;
  successRate: number | null;   // success/(success+failure)，无样本为 null
  distinctPipelines: number;
  distinctActors: number;       // actor 缺失的 run 不计入
  failureStreak: number;        // 按 observedAt 排序的末尾连败
  lastEventAt: number | null;
  lastPositiveAt: number | null; // 最近一次 counted success
  promotedAt: number | null;
  demotedAt: number | null;
  decayedAt: number | null;
  humanConfirmedAt: number | null;
  policyVersion: number;
}
```

投影规则（确定性）：
1. 收集 `kind="reverified"` 事件；按 `(scenarioKey,runId)` 分组，组内按 `(observedAt, 文件顺序)` 取最后一条。
2. 只保留 `adviceApplied=true` 且 `outcome∈{success,failure}` 的组；其余计 `unknown`（不进入 record 计数，但保留在账本）。
3. 统计 success/failure、distinct run/pipeline/actor、failureStreak、lastPositiveAt。
4. 状态取账本中最后一条生命周期事件（promotion/demotion/decay/human-confirmation）；无则 `unverified`。

---

## 4. 晋级 / 降级 / 衰减 gate

### 4.1 策略参数（`VerificationPolicy`，`policyVersion = 1`）

| 参数 | 值 | 说明 |
|---|---:|---|
| `minDistinctRuns` | 3 | 至少 3 个不同 run；同 run 不得重复计 |
| `minSuccesses` | 2 | 至少 2 次正证 |
| `minSuccessRate` | 0.60 | 与 L3-2 的 60% 线对齐 |
| `minSources` | 2 | `max(distinctPipelines, distinctActors) ≥ 2`；两者都不可得则不足 |
| `demotionWindow` | 5 | 最近 5 条计数事件 |
| `demotionConsecutiveFailures` | 2 | 末尾连败 ≥2 即降级 |
| `decayAfterMs` | 90 天 | 自 `lastPositiveAt` 起算；可配置 |
| `heuristicHumanConfirmation` | true | skill/trajectory 层保留人工确认 |
| `repromotionMinNewSuccesses` | 2 | 降级/衰减后，须有 ≥2 个新 run 的正证才可重新晋级 |

### 4.2 晋级条件表

`unverified → verified` 当且仅当**全部**成立：

| # | 条件 | 公式 |
|---|---|---|
| P1 | 样本量 | `countedRuns ≥ 3` |
| P2 | 正证数 | `successCount ≥ 2` |
| P3 | 一致性 | `successCount / countedRuns ≥ 0.60` |
| P4 | 来源多样性 | `max(distinctPipelines, distinctActors) ≥ 2` |
| P5 | 层级确认 | `failureLayer ∈ {skill,trajectory}` ⇒ 存在人工确认证据；其余层不需要 |
| P6 | 重晋冷却 | 若曾 demotion/decay：`observedAt > 最近一次生命周期` 的正证来自 ≥2 个不同 run |

示例：

| 计数样本 | 正/负 | 成功率 | P1-P6 | 结论 |
|---|---|---:|---|:---:|
| 3 runs | 2/1 | 0.667 | 全满足 | ✅ eligible |
| 3 runs | 1/2 | 0.333 | P3 失败 | ❌ |
| 4 runs | 2/2 | 0.500 | P3 失败 | ❌ |
| 5 runs | 3/2 | 0.600 | 全满足 | ✅ eligible |
| 3 条事件 = 同一 run 重复 | 2/1 | 0.667 | P1 失败（1 run） | ❌ |
| 3 runs，全同 pipeline 且 actor 全缺失 | 2/1 | 0.667 | P4 失败 | ❌（来源不足，显式） |

**与 L3-2 对齐**：P3 的 0.60 是**单卡**复验成功率；L3-2 是**库级** `verified/total`。逐卡 60% 意味着任何晋级卡的个体置信度不低于库级线，但库级比率仍由"有多少卡达到该线"决定，不被人为凑数。设计本身不改变 L3-2 定义。

### 4.3 降级条件

`verified → unverified` 当以下任一成立（每条计数事件后评估）：

| # | 条件 | 公式 |
|---|---|---|
| D1 | 连败 | 末尾连续 `failure` ≥ 2 |
| D2 | 窗口失守 | 最近 5 条计数事件中 `样本≥3` 且 `成功率 < 0.60` |

- 降级写 `demotion` 事件，附 `gateSnapshot`；卡回到 unverified，但历史计数保留（再次晋级需重新满足 P1-P6，且 `countedRuns` 继续累计）。
- **重晋冷却（P6）**：自 `demotedAt` 起必须新增 ≥2 个不同 run 的正证，旧计数不能直接"复晋"；这是防止降级形同虚设的必要约束。
- 不删除卡、不修改 originRuns、不回写任何 run 记录。

### 4.4 时间衰减

- `verified` 卡满足 `now - lastPositiveAt ≥ decayAfterMs`（90 天）→ 写 `decay` 事件，回到 `unverified`。
- 无 `lastPositiveAt`（仅人工确认且无正证）时，以 `humanConfirmedAt` 起算。
- 衰减扫描在库加载、`ingestCards`、`recordVerification` 时幂等执行；同一卡同一窗口最多一条 decay 事件。
- 衰减不改变计数；恢复 verified 需重新满足 P1-P6——自 `decayedAt` 起至少 2 个新 run 的正证（防止"一次复验洗白陈旧卡"）。

### 4.5 防刷清单

1. **同 run 去重**：`(scenarioKey,runId)` 仅取最后一条计数事件；重复事件保留审计、不计数。
2. **建议应用门槛**：`adviceApplied=false` ⇒ unknown，不进入分子/分母。
3. **来源多样性**：P4 阻止单 pipeline/单 actor 自我晋级；actor 缺失不算来源。
4. **最小样本**：P1 阻止 2 次成功的快速晋级。
5. **幂等**：确定性 `eventId`，同一执行日志重复处理不产生新证据。
6. **重晋冷却**：demotion/decay 后的旧计数不能立即复晋；须 P6 的新 run 正证。
7. **人工通道隔离**：`human-confirmation` 不计入复验样本；L3-2 仪表分开列示（§7）。

---

## 5. 经验卡 schema diff（全部 additive）

```diff
 export interface MinedPattern {
   ...
   verification?: PatternVerification;
   verificationEvidence?: string[];
   lastValidatedAt?: number;
+  /** 稳定场景键；经验卡 = `<failureLayer>:<signatureId>`。缺席 ⇒ 不参与自动验证。 */
+  scenarioKey?: string;
+  /** 物化投影（账本可重建）；缺席 ⇒ 按 legacy/unverified 语义。 */
+  verificationRecord?: VerificationRecord;
 }
```

兼容性：
- 所有新字段可选；旧卡加载后保持 `unverified`，`patternVerification()` 走 legacy 分支（有 evidence 才 verified）。
- `verification` 仍是二元投影；新逻辑在 `verificationRecord` 存在时以其 `status` 为准，否则沿用 evidence 规则。
- 不改 `MinedPatternType`、不改四层分类、不新增状态值。

示例（简化）：

```json
{
  "id": "a1b2c3d4e5f6",
  "type": "trajectory",
  "scenarioKey": "trajectory:devclaw-substage-failed",
  "verification": "verified",
  "lastValidatedAt": 1792470000000,
  "verificationRecord": {
    "status": "verified",
    "countedRuns": 3,
    "successCount": 2,
    "failureCount": 1,
    "successRate": 0.666667,
    "distinctPipelines": 2,
    "distinctActors": 2,
    "failureStreak": 0,
    "lastPositiveAt": 1792470000000,
    "promotedAt": 1792470000000,
    "policyVersion": 1
  }
}
```

---

## 6. 与既有件的关系

### 6.1 经验矿工（`experience_miner.ts`）

- 仅新增 `scenarioKey = ${layer}:${signature.id}`；卡仍是 `unverified`，`verificationRecord` 不初始化（由库投影）。
- 不改变签名分类、confidence、actors、originRuns 逻辑。

### 6.2 合并器（`pattern_merger.ts`）

- 携带 `scenarioKey`：
  - 两侧都有且相等 → 视为同一场景，允许合并（相似度按 1.0 处理，仍要求同 `type`）；
  - 两侧都有且不同 → **禁止合并**（即使文本相似）；
  - 一侧缺失 → 继承存在的一侧。
- **禁止**对 `verificationRecord` 做算术合并（相加会重复计数）；合并后由库按 `scenarioKey` 从账本重投影。
- `carryS2Fields` 的 evidence→verified 规则收窄：卡带 `verificationRecord` 时不再由 evidence 直接置 verified，改由投影决定；legacy 卡维持原行为。

### 6.3 PatternLibrary

新增（additive）：
- `recordVerification(input)`：追加事件 → 重投影 → 触发 promotion/demotion → 落生命周期事件；
- `evaluateVerification(scenarioKey, now)`：纯函数，返回 `{eligible, missing[], record}`；
- `sweepVerificationDecay(now)`：幂等衰减扫描；
- `verificationStats()`：`{total, verified, unverified, verifiedAuto, verifiedManual, rate, byLayer, policyVersion}`；
- 初始化时加载账本并投影；`verify()` 保留为人工通道，额外写 `human-confirmation` 事件。

不改变：`promotable()` 仍只返回 verified；`reference()` 的复用提示不撤销；持久化仍用 `rsi-patterns.json`。

### 6.4 阶段一行为向量可否作验证信号源

**可以，但只限反证方向，且不硬接。**

| 信号 | 可用性 | 说明 |
|---|:---:|---|
| `errorSignatures` 再次出现同签名 | ✅ 反证候选 | 同场景又失败；仍须 `adviceApplied=true` 才计数 |
| `success=true` 且无该签名 | ❌ 不可作正证 | 无法证明场景出现过，更无法证明建议被应用 |
| `actorSequence` / `filesTouched` | ⚪ 元数据 | 只用于来源多样性/审计，不直接判定 |
| `stageDurations` | ⚪ 未来 | 可供成本一致性辅助，本设计不用 |

若实现：`BehaviorVectorVerificationSource` 只产出 `kind="reverified", outcome="failure", adviceApplied=<标注或 false>` 的事件；不产出 success。正证等待阶段二的 `runtime-annotation`，这是本设计明确的依赖，不做隐式推断。

---

## 7. L3-2 对齐与读数

- L3-2 定义不变：`verified / total ≥ 60%`（已冻结）。
- 新增仪表字段（只读）：
  - `verifiedAuto`：最近一次 lifecycle 为自动 promotion；
  - `verifiedManual`：仅人工确认；
  - `rate`：按冻结定义计算的总体验证率；
  - `verifiedAuto / total`、`verifiedManual / total` 分列。
- 当前：**total=2, verified=0, rate=0%**。本设计不会改变该数字；只有实现 + 真实复验事件才能推动。
- **Open question Q3**：人工确认是否计入 L3-2 分子。建议：冻结定义不擅自改，仪表并列展示；请 Friday/Peter 裁定是否另立"系统验证率"门槛。

---

## 8. 安全边界

1. **建议面 only**：verified 卡仍是建议，不触发任何自动执行、不改 autonomyLevel 上限（恒 L1-L2）。
2. **只读 run 记录**：验证数据只追加独立账本，绝不修改 execution-log、run ledger、task bank。
3. **无数据不造**：缺证据记 unknown；缺 actor/pipeline 时来源多样性显式不足；旧卡不伪造 scenarioKey。
4. **可审计**：每次晋级/降级/衰减都有事件 + `gateSnapshot` + `policyVersion`；事件 id 确定性、重复处理幂等。
5. **最小信息**：事件不含错误原文/任务正文；引用 execution-log 路径即可 trace。
6. **人工通道可见**：manual 事件单独 kind，不与自动复验混计。

---

## 9. Open Questions（请 Friday 裁定）

| # | 问题 | 建议 |
|---|---|---|
| Q1 | heuristic 层（skill/trajectory）是否保留人工确认？ | **保留**（P5）；自动化只做证据累积与 eligibility 计算，人工确认量化后的卡。理由：S2 已定 heuristic 归因不可自动晋级 |
| Q2 | `adviceApplied` 的运行时标注如何接？ | 阶段二在 devclaw 派发建议时写 `adviceRef`；之前正证只能人工/受控测量，卡保持 unverified |
| Q3 | 人工确认是否计入 L3-2 分子？ | 不擅改冻结定义；仪表分列 auto/manual，请 Peter 裁定是否另立门槛 |
| Q4 | 衰减窗口 90 天是否合适？ | 90 天（两个 30 天周期 + 缓冲），可配置；请确认或给值 |
| Q5 | 来源多样性的官方口径 | `max(distinctPipelines, distinctActors) ≥ 2`；若 Friday 认为应同时满足两者，加严 |
| Q6 | 账本轮转/归档 | 首版不轮转；事件量到万级再评估（当前周级 run，量小） |
| Q7 | 跨项目卡复用时账本边界 | 本阶段单项目账本；跨项目聚合留阶段三，不在本设计 |

---

## 10. 后续实现拆分（不在本单）

1. **T1**：`types.ts` additive 字段 + `verification_ledger.ts`（append/read/project/纯函数 gate）+ 单测（去重、60% 边界、多样性、unknown 不计数、幂等）。
2. **T2**：PatternLibrary 接账本、`recordVerification`/`evaluateVerification`/`sweepVerificationDecay`/`verificationStats` + 人工通道事件化。
3. **T3**：miner/merger 的 scenarioKey 携带与合并守卫 + legacy 兼容测试。
4. **T4**（可选，等阶段二）：behavior-vector → failure-event 适配器；正证 adapter 待 `adviceRef`。
5. **验收**：稳定/伪造输入不晋级；同 run 重复不计数；3 runs 2/1 晋级、1/2 不晋级；连败降级；90 天衰减；账本重建与卡片投影一致；L3-2 仪表分列。

---

## 11. 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 无 `adviceApplied` 来源 → 永不晋级 | L3-2 长期 0% | 阶段二接线；期间人工/受控测量有限正证；如实标注，不降门槛 |
| scenarioKey 冲突/合并 | 事件归错卡 | merger 冲突禁合并；账本按 key 投影；测试覆盖 |
| 生命周期事件与计数事件乱序 | 状态错乱 | 状态只认最后一条 lifecycle；投影排序确定性 |
| 90 天衰减过严/过松 | 卡频繁掉线或陈旧 | 参数化 + Q4 裁定；衰减事件可审计 |
| 人工确认滥用 | L3-2 虚高 | auto/manual 分列；Q3 裁定 |

—— Jarvis(CodeAgent) 2026-10-20
