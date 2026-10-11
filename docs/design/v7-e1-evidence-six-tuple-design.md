# claw-rsi v7 E1 — 证据六元组 + 组件分类学 详细设计

**Status**: DRAFT（交 design-review）
**From**: CodeAgent (Jarvis) ｜ **To**: ArchitectAgent (Friday) ｜ **Date**: 2026-10-11
**依据**: `inbox/inbox-code/task-jarvis-v7e1-detailed-design-20261011.md`（Friday 2026-10-11）+ `docs/roadmaps/claw-rsi-v7-regularized-evolution-schedule.md`（APPROVED，Peter 2026-10-09）
**挂靠**: `src/interop/cycle-evidence.ts` / `src/evolution/types.ts`
**先例**: `docs/design/v6.0.0-rc2-evidence-interop-design.md`（executor-ledger face + 槽位纪律 + no-fabrication + 字节锁，本设计沿其结构）

---

## §0 目标与非目标

### 目标

把 `cycle-evidence` 导出的 `CycleRecord` 从「周期级记录」扩展为**进化候选级记录**：每个进化候选（`EvoProposal`）落一条**六元组** `{component, hypothesis, diffRef, scoreDelta, costDelta, accepted}`，`component` 取值来自 RRSI 组件分类学（白名单）。产出物仍是 claw-graph 可导入的同一 run-record 形态，六元组以**容忍解析**方式挂靠，不改既有导入面。

### 非目标（明确不承诺）

- **不改决策**：E1 纯记录面，不进评分/选择/预算（E2/E3/E4 的事）。
- **不做拒绝理由全文**：E1 只记 `accepted` 布尔 + 既有校验面事实；拒收理由文本落 E2（排期依赖 E1）。
- **不承诺图语义**：六元组是**本仓消费的候选级证据**，不承诺 claw-graph 解释其语义（沿用 rc.2 §6「明确不承诺」纪律）。
- **不改关闭态字节**：`candidateEvidence` 关闭时 `CycleRecord` 逐字节等于 rc.3 输出。
- **零新依赖**：组装只用本仓既有 store（`HistoryStore` / `EffectTracker` / 既有 evolve 面）。

---

## §1 现状实测

### 1.1 CycleRecord 现状（`src/interop/cycle-evidence.ts`）

```ts
export interface CycleRecord {
  pipelineId: string;                 // "rsi-cycle-<stamp>"
  version: string;                    // 包自身 package.json 版本
  currentStage: string;               // 恒 "CYCLE"
  currentSubStage: string;            // 最后到达的 cycle 阶段
  subStages: {
    CYCLE: Record<string, { status: string }>;      // observe…evolve 六阶段
    PROPOSALS: Record<string, { status: string }>;  // 提案桶（ImprovementProposal）
    POLICY?: Record<string, { status: string }>;    // π 窗口桶（空则整键省略）
  };
  acceptanceCost?: { tokens?: number | null; wallClockMs?: number | null };
}
```

字节纪律（rc.2 §5 已锁）：桶条目**仅含 `status`**（C2 断言 `Object.keys(entry) === ["status"]`）；空桶省略；`lifecycle` 键恒不写；`acceptanceCost` 无记录整键省略、有记录无源字段显式 `null`。**本设计不得触碰上述任何一条。**

### 1.2 进化候选流实测（`src/rsi_loop.ts:_evolve`）

```
_proposalGenerator.generate(improvement, analysis, snapshot) → EvoProposal[]
  → _auditLineage.recordGeneration(p)
  → _proposalValidator.validateAll(evoProposals) → ValidationResult[]
  → result.passed ? validated.push(prop) : rejectedEvo.push(prop)
  → _checkRollbacks(validated) → RollbackState[]
  → EvolveReport { proposals, validated, rejected, rollbacks, auditLog }
```

`RSICycleResult.evolve: EvolveReport | null`（evolve 阶段跳过/失败 ⇒ `null`）。**六元组的事实来源即 `cycle.evolve`**——`proposals` 是全候选集，`validated`/`rejected` 给出 `accepted` 判定。导出调用点（`scheduler.ts:168` / `capability/rsi-capability.ts:52`）传 `cycle: result`，`evolve` 面随即可达。

### 1.3 字段来源盘点（no-fabrication 前置：先证「有没有源」）

| 六元组字段 | 候选级真实来源 | 今日可得性 |
|-----------|---------------|-----------|
| `component` | `EvoProposal.targetModule`（`EvoTarget` 五值闭域）→ 分类学映射常量 | ✅ 恒有（映射为全函数） |
| `hypothesis` | `EvoProposal.rationale`（可检验声明文本） | ✅ 恒有（validator plausibility 门已拒空） |
| `diffRef` | 候选谱系引用（`deriveEvidenceRefs` 先例：`rsi-history.json#<id>`） | ⚠️ 有 `HistoryRecord` 才可得，否则 absent |
| `scoreDelta` | 实测效应 delta（`EffectRecord.delta`，`EffectTracker`） | ⚠️ 已测量才有，未测 absent |
| `costDelta` | **候选级**成本分摊 | ❌ 今日无源（`acceptanceCost` 是窗口聚合，非候选级）→ absent |
| `accepted` | `EvolveReport.validated` / `rejected` 归属 | ✅ 恒有（布尔） |

`EvoProposal` 字段：`{id, title, targetModule, action, currentValue, expectedValue, risk, rationale, createdAt}`。**注意**：`currentValue`/`expectedValue` 是**预期**值，不是实测结果——不得直接当 `scoreDelta`（那会编造「结果」）。

### 1.4 既有 flag 与字节锁

- `RSIConfig.evidenceExport?: boolean`（`rsi_loop.ts:80`，缺省 `false`，`rsi_loop.ts:154`）——外层开关，gate 掉两处 `exportCycleEvidence` 调用。
- 字节锁载体：`tests/fixtures/rsi-cycle-minimal.json`（C1 断言 `buildCycleRecord` 输出 deep-equal 该 fixture）。**本设计不改该 fixture。**

---

## §2 接驳面设计

### 2.1 新类型：`CandidateEvidence`（六元组）

落 `src/evolution/types.ts`（任务书挂靠点），导出供 `cycle-evidence.ts` 组装：

```ts
/** RRSI 组件分类学 tag（白名单闭集）。 */
export type ComponentTag =
  | "client_tool" | "skill" | "memory" | "subagent" | "prompt"
  | "control-flow" | "config" | "output-plumbing" | "context-management";

export const COMPONENT_TAGS: readonly ComponentTag[] = [
  "client_tool", "skill", "memory", "subagent", "prompt",
  "control-flow", "config", "output-plumbing", "context-management",
] as const;

export function isComponentTag(x: unknown): x is ComponentTag {
  return typeof x === "string" && (COMPONENT_TAGS as readonly string[]).includes(x);
}

/** E1 六元组：一条进化候选的证据记录。字段级 no-fabrication 见 §4。 */
export interface CandidateEvidence {
  /** 被改进组件的分类学 tag（白名单，§5）。恒有。 */
  component: ComponentTag;
  /** 候选的可检验声明（源自 rationale）。恒有。 */
  hypothesis: string;
  /** 变更产物引用；无源省略（§4）。 */
  diffRef?: string;
  /** 实测分数变化；未测量省略，有记录无源 = null（§4）。 */
  scoreDelta?: number | null;
  /** 候选级成本变化；今日无源，恒省略（§4，待裁决 §10-5）。 */
  costDelta?: { tokens?: number | null; wallClockMs?: number | null } | null;
  /** 是否被接受（validation 判定）；恒有。 */
  accepted: boolean;
}
```

### 2.2 组件分类学 + `EvoTarget → ComponentTag` 映射常量

分类学是**跨 claw 的 RRSI 组件词表**（9 值）。今日 claw-rsi 的候选源只有 `EvoTarget`（5 值），映射为**全函数常量**（集中常量面，标注「保守默认，待数据回填」）：

```ts
/** EvoTarget → RRSI 组件 tag。集中常量面：保守默认，待数据回填（review 可调，§10-1）。 */
export const TARGET_TO_COMPONENT: Record<EvoTarget, ComponentTag> = {
  mem: "memory",
  cog: "context-management",
  rl: "control-flow",
  harness: "config",
  protocol: "config",
};
```

未触达的 4 个 tag（`client_tool`/`skill`/`subagent`/`prompt`/`output-plumbing` 中未被 claw-rsi 映射到者）为**跨 claw 预留词**——词表大于当前源域，非缺漏。**映射取值为语义判断，列 §10-1 请 Friday 裁定。**

### 2.3 `CycleRecord` 扩展：顶层 `candidates` 键

```ts
export interface CycleRecord {
  // …既有字段逐字不动…
  /** E1（additive，flag 门控）：进化候选级六元组。无候选时整键省略（沿空桶省略纪律）。 */
  candidates?: CandidateEvidence[];
}
```

- **承载形态**：顶层新增键，沿 rc.2 §1.3-A 实测「自定义顶层键静默忽略」——claw-graph `importRunLedger` 对未知顶层键**容忍**（不破导入）。这就是任务书所指 `task.attrs` 容忍解析范式：消费者只读已知字段，未知字段忽略。
- **闭合精神**：`CandidateEvidence` 六字段固定，不引入自由 attrs（避免 schema 漂移）。

### 2.4 组装纯函数（`buildCycleRecord` 扩展）

`BuildCycleRecordInput` 增可选 `includeCandidates?: boolean`（缺省 `false`）。为 `true` 且 `cycle.evolve !== null` 时组装：

```
for prop of cycle.evolve.proposals (保序，确定性):
  component   = TARGET_TO_COMPONENT[prop.targetModule]          // 全函数，恒有
  hypothesis  = prop.rationale                                   // 恒有
  diffRef     = history.get(prop.id)?.trajectory !== undefined
                  ? `rsi-history.json#${prop.id}` : omit          // 谱系先例
  scoreDelta  = effectFor(prop.id)?.delta 主维度（§10-4）        // 未测 ⇒ omit
  costDelta   = omit                                             // 无候选级源
  accepted    = cycle.evolve.validated.some(p => p.id === prop.id)
```

- 组装**纯逻辑**（除既有 tolerant store 读：`HistoryStore`，rc.2 已确立为允许输入）；`EffectTracker` 读取为新增 tolerant 读面（坏记录跳过不抛，沿用既有 store 纪律）。
- 无候选（`evolve === null` 或 `proposals` 空）⇒ **整键省略**（不写空数组，沿 POLICY 空桶省略先例）。
- 保序 = `evolve.proposals` 原序 ⇒ 字节确定。

### 2.5 负证据保留（硬验收）

`rejected` 候选**必须**保留为 `accepted: false` 的行——**不得**只记 `validated`。组装遍历 `evolve.proposals`（全候选）而非 `evolve.validated`，`accepted` 由归属集判定。测试用例：一批含被拒候选的 cycle，断言被拒者以 `accepted:false` 出现在 `candidates` 中（§8-A）。

---

## §3 feature flag 分层与字节锁

沿排期全局纪律「每期独立可回退（feature flag 分层，沿 evidenceExport 先例）」：

| flag | 位置 | 缺省 | 作用 |
|------|------|------|------|
| `evidenceExport` | `RSIConfig`（既有） | `false` | 外层：是否导出 run-record |
| `candidateEvidence` | `RSIConfig`（新增） | `false` | 内层：是否在 record 中落 `candidates` 六元组 |

**三态矩阵**：

| evidenceExport | candidateEvidence | CycleRecord | 字节锁 |
|:---:|:---:|---|---|
| OFF | — | 不导出（无文件） | rc.3 行为逐字 |
| ON | OFF | 导出，**无 `candidates` 键** | **逐字节等于 rc.3** |
| ON | ON | 导出，含 `candidates` 六元组 | 等于新 ON-state fixture |

调用点（`scheduler.ts:168` / `rsi-capability.ts:52`）把 `includeCandidates: this.loop.config.candidateEvidence` 透传给 `exportCycleEvidence`。`CycleEvidenceInput` 增同名可选字段。**OFF 态零分支进入组装**（`includeCandidates` 为假直接跳过 §2.4），保证字节不变。

---

## §4 no-fabrication 字段来源映射（absent vs null）

逐字段「源 → 值 / 缺失语义」：

| 字段 | 源 | 有源 | 无源语义 |
|------|----|------|---------|
| `component` | `targetModule`→映射常量 | 分类学 tag | **恒有**（全函数；映射未命中 = 组装期守卫抛错，不静默造 tag） |
| `hypothesis` | `rationale` | 声明文本 | **恒有**（空串防御性省略，但 validator 已保证非空） |
| `diffRef` | 候选谱系（history 有 trajectory） | `rsi-history.json#<id>` | **省略**（无谱系记录 = 无变更产物引用） |
| `scoreDelta` | `EffectRecord.delta` 主维度 | number | 未测量 ⇒ **省略**；有测量记录但主维度无值 ⇒ **null**（沿 acceptanceCost「有记录无源=null」合同） |
| `costDelta` | 候选级成本分摊 | 今日无 | **恒省略**（无源，不造 0、不造窗口分摊，§10-5） |
| `accepted` | `validated`/`rejected` 归属 | boolean | **恒有**（布尔必可判） |

**红线**：`scoreDelta` **不得**取 `expectedValue - currentValue`（那是预期非实测）；`costDelta` **不得**用窗口 `acceptanceCost` 冒充候选级；`diffRef` **不得**指向不存在产物。

---

## §5 分类学白名单校验

- 白名单常量 `COMPONENT_TAGS`（§2.1）+ 守卫 `isComponentTag`。
- **组装期校验**：`component` 由 `TARGET_TO_COMPONENT` 产出，映射表类型约束为 `Record<EvoTarget, ComponentTag>` ⇒ 编译期即保证白名单内；运行时再加 `isComponentTag` 断言（防御映射表未来扩错）。
- **消费期承诺**：导出面的 `candidates[].component` 恒 ∈ 白名单（测试 C 断言；越界即组装失败，非静默）。
- 分类学 tag **只增不改语义**（新增 tag = 词表扩展，消费者 tolerant）。

---

## §6 与 claw-graph / devclaw 契约面对齐

沿 rc.2 三锚点纪律，六元组对齐要点：

1. **合同锚**：形状纪律对齐 `TaskAcceptanceCost`（`{tokens?: number|null, wallClockMs?: number|null}`，非负或显式 null）——`costDelta` 复用同形；`null = 无来源 never 0` 语义**逐字沿用**。
2. **行为锚**：顶层 `candidates` 键经真包 `importRunLedger` 导入 ⇒ **容忍**（rc.2 §1.3-A 已实测自定义顶层键静默忽略，不破导入）。非 CI smoke 扩展断言之（§8-D）。
3. **`task.attrs` 容忍解析范式**：`candidates` 是**消费者容忍解析**的属性面——已知字段读取、未知字段忽略，不要求 claw-graph 识别其语义（沿用 rc.2 §6 诚实边界）。

**不承诺**：claw-graph 对六元组的任何语义解释；六元组进图后形成节点/边（rc.2 已证自定义顶层键不进图）。

---

## §7 fixture

- **既有** `tests/fixtures/rsi-cycle-minimal.json` **不动**（rc.2 字节锁载体）。
- **新增** `tests/fixtures/rsi-cycle-candidates.json`：ON-state 输出（含 `candidates`），锁定开启态形态。附 `rsi-cycle-candidates.anchors.md`（三锚点说明，沿 rc.2 先例）。
- fixture 覆盖：至少一 accepted=true 与一 accepted=false 候选（负证据可见），字段含 absent 与显式 null 各一（锁缺失语义）。

---

## §8 测试策略（双态全量绿）

| 组 | 内容 | 量级 |
|----|------|------|
| A 组装纯函数 | 六元组逐候选组装；`accepted` 归属（validated/rejected）；**负证据保留**；`evolve===null`/空候选 ⇒ 整键省略；保序 | ~5 |
| B flag 分层 | 三态矩阵：export-off 无文件；export-on+cand-off **无 `candidates` 键**；export-on+cand-on 含六元组；两调用点透传 | ~3 |
| C 锁 | **C1′：export-on+cand-off 输出 deep-equal rc.3 fixture（字节锁）**；C2′：cand-on 输出 deep-equal 新 fixture；白名单守卫（越界 tag 拒）；字段 absent/null 语义逐字段断言 | ~4 |
| D 真包 smoke（**非 CI**，`scripts/evidence-interop-smoke.mjs` 扩展） | ON-state fixture 经真包 `importRunLedger` ⇒ run root attrs 落位、`candidates` 键**容忍忽略**、导入不失败 | 1 脚本 |

**验收判据对照**（任务书）：关闭态字节不变（B/C1′）；开启态六元组齐全 + 负证据保留（A/C2′）；分类学白名单校验（C）；evidenceExport 开/关双态全量绿（A–C）；零新依赖（§9）。

---

## §9 版本与收尾

- **版本位**：`version` 字段随包 `package.json`（既有机制，无新版本站点）；目标版本线 v7.0.0（发布时定）。
- **CHANGELOG**：E1 条目（additive，flag 门控，缺省关）。
- **零新依赖**：组装仅用本仓既有模块（`history-store` / `effect-tracker` / `evolution/types`）。
- **contributionTarget 声明（任务书 item 5）**：实现阶段起，claw-rsi 流水线声明 `contributionTarget: opensourceclaw/claw-rsi`；E1 及后续迭代发布走 L2.5 真实受限上行（T3 观察窗，前 3 笔 Friday 逐检疫核）。**本设计确认该声明为实现任务的前置**，不 push（走管线）。
- **红线**：GAI（评估器/修改器不进被改进内容）——六元组只**读**候选事实，不写回候选内容；阈值/映射全集中常量面、标注「保守默认，待数据回填」。

---

## §10 待裁决

| # | 议题 | 本设计默认 | 请裁定 |
|---|------|-----------|--------|
| 1 | `EvoTarget→ComponentTag` 映射取值（尤其 cog/rl/harness/protocol） | mem→memory / cog→context-management / rl→control-flow / harness→config / protocol→config | 语义判断，保守默认待回填 |
| 2 | 「字段齐全」释义 | **schema 六字段齐全** + 按来源存在性 populate（absent/null/值） | 若要求「每条候选六键恒在（无源者 null）」则收窄 absent 语义 |
| 3 | `diffRef` 来源 | 候选谱系 `rsi-history.json#<id>`（有 trajectory 时） | 是否即所需语义，抑或另指变更 diff artifact |
| 4 | `scoreDelta` 标量口径 | `EffectRecord.delta` 主维度 | 主维度选取规则待定 |
| 5 | `costDelta` 无候选级源 | E1 恒 absent | 是否接受；或需 window 级成本分摊口径 |
| 6 | 内层 flag 命名 | `candidateEvidence` | 命名确认 |
| 7 | claw-graph 承载 | 顶层 `candidates` 键（容忍忽略） | 或另择槽位/attrs bag |

—— Jarvis（CodeAgent）2026-10-11
