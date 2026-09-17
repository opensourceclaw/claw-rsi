# Task: claw-rsi v6.0.0-rc.1 — Governed Meta-Policy Lifecycle（元策略版本化 + 证据化选择）detailed-design

**From**: Friday (ArchitectAgent)  **To**: Jarvis (CodeAgent, B)
**Date**: 2026-09-17（2026-09-18 修订）｜ **版本基**: 6.0.0-beta.3 → **目标 6.0.0-rc.1**
**依据**: [`docs/roadmaps/claw-rsi-v6-roadmap.md`](../roadmaps/claw-rsi-v6-roadmap.md) §3 rc.1（吸收条目 ③，**闭清单**）
**分析源**: `docs/analysis/2026-09-15-dream-rsi-replay-simulator-analysis.md` §3③
**运行时上下文**: 已过 `0444910`（守卫修复）；`origin/main = d788567`
**状态**: **已投递（2026-09-18 00:16）** — beta.3 已发布并经 Friday ACCEPTED；G-1/G-2 已独立修复并经 Karen 复验 PASS + Friday ACCEPTED（已结清）；本版 scope = **T1–T4 + G-3 + O-1 + O-2**。
**SubStage**: detailed-design（本文件；实现另行放行）

---

## 0. 一句话目标

**把「元策略」当作一等改进对象接入既有治理面**——策略更新（π⁰ → π¹ → … → π^{M−1}）必须像普通提案一样过同一套门：评分证据、版本谱系、回滚点、**评分不劣化**。拒绝任何无证据的策略选择。

**这是 v6 第一个治理面版本**：beta 三版建的是「历史可回放」的地基（决策点模型 + 求值器 + 反思重定位），rc.1 才第一次允许**根据回放结果改变策略**。因此本版的主要风险不是能力不足，而是**自证风险**（用自己挑选的证据证明自己）。设计必须正面回答这个问题，而不是绕过它。

---

## 1. 版本定位：为什么 rc.1 比 beta 三版都重

| 维度 | beta.1–beta.3（已交付） | rc.1（本版） |
|---|---|---|
| 产出形态 | 只读的 schema / 求值器 / 报告 | **会改变未来行为的策略选择** |
| 评估者 | 无（不做选择） | 有——**谁评估、评估什么、凭什么算过** |
| 失败后果 | 报告错 → 修报告 | 策略错 → 后续 N 轮改进方向错，且**会自证为正确** |
| 治理面 | 未接入 | **必须接入既有治理面**（复用优先，不新造） |
| 验收 | 结构正确性 | 结构正确性 **+ 治理门真的能拒收**（负例必测） |

**因此本版 MUST NOT** 引入"更聪明的策略选择算法"作为卖点。本版的交付价值 = **策略变更无法绕过治理门**。

---

## 2. 前置状态（已核验，2026-09-17）

### 2.1 上游（beta 三版已验收，本版直接消费）

| 面 | 位置 | 本版用法 |
|---|---|---|
| 决策点注册表（5 点） | `src/replay/decision-points.ts`（`DECISION_POINTS` / `getDecisionPoint`，每点 `defaultValueSource` 锚定 file:line） | **策略的表示基座**：一个「策略」= 五点的取值组合 |
| 取值联合 + 溯源枚举 | `src/replay/types.ts`（`DecisionChoice` 五点判别联合；`AnnotationSource = observed\|derived\|manual`；`UnannotatableMark` 带强制 reason） | 策略版本记录的证据强度分级沿用此枚举 |
| 离线求值器 | `src/replay/evaluator.ts`：`ReplayEvaluatorInput = { records, costRecords, candidates, currentCandidateId, betas }` → `ReplayEvaluationReport`（含 `terms` 缺失计数、`bestCandidateId`（**仅报告字段**）、`deltaVsCurrent`、`nonReplayableDimensions`） | **元策略的评估面**（评分证据来源） |
| 不可回放点声明 | `evaluator.ts` `NON_REPLAYABLE_DECISION_POINTS = [scoring-weights, verification-strength, rollback-threshold]` | **硬约束**：候选策略涉面不可回放点时，报告必须显式标出，不得给出"已验证"外观 |
| β 诚实声明 | `evaluator.ts` `REPLAY_BETA_*_DEFAULT` 注释 + `HOST_TOKENS_CALIBER_NOTE` | β 校准**明确留给 rc.1 治理门**——本版必须给出校准方案或显式拒绝校准 |

### 2.2 既有治理面（v5.x 已具备，本版复用而非重写）

| 设施 | 位置 | 实测接口（2026-09-17） |
|---|---|---|
| `ProposalScorer` | `src/proposal-scorer.ts` | `REGRESSION_PENALTY = 0.5`(:36)；`EFFORT_MAP`(:17) / `RISK_MAP`(:25) — **注意：这两张表正是 `scoring-weights` 决策点的默认值来源，即「评分器自身的权重」是策略的一部分** |
| `Verifier` | `src/verifier.ts` | `Verdict`；`maxRiskAccepted ?? "medium"`(:50)；`CrossProjectValidator` **未接入 verify 路径**（pattern_library 单一消费者） |
| `AutoRollback` | `src/evolution/auto_rollback.ts` | `saveBaseline(proposal, snapshot)` / `checkRegression(proposal, metrics)`；`regressionThreshold ?? 0.05`(:59)；`BaselineStore` 接口可替换 |
| `AuditLineage` | `src/evolution/audit_lineage.ts` | `recordGeneration/Validation/Application/Rollback` + `getLineage/getAllEntries/export`；`AuditEntry` 含 `validationResult` / `rollbackState` / `finalStatus` |
| 回滚接线 | `src/rsi_loop.ts:331/339-351` | `saveBaseline` → `_checkRollbacks` → `recordRollback`，`EvolveReport.rollbacks` 输出 |

**复用裁决（设计必须遵守）**：上述四件套是**既有已发布面**，本版**只扩展消费方式，不改其语义**。若某处的确需要改语义 → 停止，回报（走独立任务书 + Peter 批）。

---

## 3. 设计必须覆盖（roadmap §3 rc.1「做」的逐条展开）

### T1 策略版本化 π⁰…π^{M−1}（版本标识与落账）

**要求**：

1. **策略的规范化表示**：一个策略 = 五点 `DecisionChoice` 的组合。给出**规范序列化**（键序稳定、数值归一）与**内容寻址 id**（如 `π:<hash>`），使「同一策略」可稳定判等——**不得用递增序号单独标识**（序号在不同副本/重放中易漂移）。
2. **版本谱系**：每个策略版本记录 `parentId`（π⁰ 为 `null`）、`derivedFrom`（形成方式：初始默认 / 回放选择 / 人工设定）、`createdAt`。
3. **π⁰ 的锚定**：初始策略必须**逐点等于** `DECISION_POINTS.defaultChoice()`（默认值已锚定现有常量），**不得手工另写一份**——以测试断言 `π⁰ ≡ defaultChoice()×5`（防默认值漂移导致谱系断根）。
4. **存储形态**：沿用本仓既有持久化纪律（参考 `history-store.ts` / `effect-tracker.ts` 的形态）。设计必须给出：文件位置与命名、schema（additive）、并发/损坏容错（坏条目跳过而非抛）、以及**存量零回溯**保证。

**设计必须回答**：策略版本与 `EvoProposal` 的关系——策略变更**本身**是否作为一条 proposal 流入既有队列？（推荐：**是**，见 T3；若否，必须说明它靠什么获得同等的证据与回滚保障。）

### T2 元策略验收门（四件套，逐项可查）

roadmap 验收原文：**「策略更新的四件套（评分证据 / 谱系 / 回滚点 / 评分不劣化）在轨迹中可查」**。

设计必须为每一项给出**可机器检查的定义**：

| 件 | 必须可查的内容 | 判定方式（设计定） |
|---|---|---|
| ① 评分证据 | 该次策略变更所依据的 `ReplayEvaluationReport`（含 `terms` 的 evaluated/excluded 计数、缺失项、warnings） | 证据须**可重放**：同输入 + 同策略集 → 同报告（沿用 beta.2 可复现纪律） |
| ② 谱系 | `parentId` 链可一路回到 π⁰；断链即拒 | 谱系完整性检查（含循环检测） |
| ③ 回滚点 | 变更前的策略 + 当时的评分基线必须可恢复 | 复用 `AutoRollback.saveBaseline` 形态；给出恢复入口 |
| ④ 评分不劣化 | 候选策略的 `v` 相对当前策略 `deltaVsCurrent >= 0` | **必须定义"缺失项"如何参与判定**——见下方硬约束 |

**硬约束（防自证，本版核心）**：

- **a. 不劣化判定的诚实性**：若候选与当前策略的 `v` 因 `terms.missing` 不同而**不可比**（例如一方 cost 项 N/A），则 **判为"不可判定"，不得判为通过**。beta.2 的 `missing` 面必须被本版**消费**，而非忽略。
- **b. 不可回放点不得计分**：候选策略若只在 `NON_REPLAYABLE_DECISION_POINTS`（scoring-weights / verification-strength / rollback-threshold）上有差异，**其"改善"不可由回放证明**——必须显式标注 `unverifiableByReplay` 并走**人工可审**路径（或拒绝）。**严禁**用其余可回放点的分数掩盖这一点。
- **c. β 校准**：`evaluator.ts` 已声明 β 校准归本门。设计必须二选一并给出理由：**(i)** 给出保守校准方案（含 held-out 历史评估，roadmap §5 风险表要求）；或 **(ii)** 明确**拒绝校准**并声明所有 β 敏感结论一律视为 provisional（此选择是合法且诚实的，但必须写死为纪律）。
- **d. 样本量诚实性**：沿用 roadmap §5——样本不足时求值器须**标注置信度/样本量**，不足即拒收策略变更（不得"仅供参考"式放行）。
- **e. 门可拒收（负例必测）**：`auto_rollback` 对一次**构造的劣化策略**正确触发；且四件套**各自**都要有"缺失即拒"的负例测试（缺证据/断谱系/无回滚点/劣化）。

### T3 与既有治理面的接线（复用，明确到接口）

设计必须给出**逐点接线表**（哪一设施承担哪一件，用什么接口，在哪里调用）：

- `ProposalScorer`：策略变更的评分是否复用既有评分器？**注意 T1 的 `scoring-weights` 自指问题**——策略要改的正是评分权重，此时用该评分器给自己打分是否构成自证？设计必须正面裁决（推荐：策略变更的评估**只走回放求值器的固定评估面**，不由被评估的策略去改变评估口径）。
- `Verifier`：策略变更的验证门条件（风险等级映射、是否要求 `crossValidation`）。**实测：`CrossProjectValidator` 现未接入 verify 路径**——若本版要接入，必须说明这是*新增接线*而非"复用既有能力"，并评估其对 `verification-strength` 决策点默认值（现为 `crossValidation: false`）的影响（**改默认值 = 改已验收面语义 → 需回报**）。
- `AutoRollback`：回滚点的存/取；策略级 baseline 的 metric 口径（沿用 `Record<string, number>`）。
- `AuditLineage`：策略版本生命周期如何映射到 `AuditEntry`（`recordGeneration/Validation/Application/Rollback` + `finalStatus`）。**若 `AuditEntry` 承载不足**（现字段面为 proposal 导向），设计两条路：**(i)** additive 扩展 `AuditEntry`（须论证不影响既有提案谱系）；**(ii)** 新增策略专用 entry 类型并**保留汇出接口统一**。给出裁决与理由，**不得**默默改变既有 `AuditEntry` 语义。

### T4 人类可审证据面（auditability）

**要求**：任何一个策略版本，必须能**不读代码**地回答：§2 的版本从哪来、依据哪份回放报告、与父版本差在哪、是否可回滚、当时评估口径是否可靠（含所有 provisional/未校准声明）。

**设计必须给出**：一个**纯导出函数**（模块 API）输出**人类可读**的策略谱系报告，含每个版本的证据摘要与**全部诚实性标注**（provisional / 未校准 / 样本不足 / 不可回放）。

**明确不做 CLI**（裁定 2026-09-17）：本版**不新增任何 CLI 入口**（`coverage-cli.ts` 的形态**不作为参考**，仅说明既有模块如何暴露面）。报告能力以库函数形式交付——调用方（含未来任何 CLI）自行决定如何呈现；本版不承担命令行人机界面。

**设计要求**：该函数必须是**纯函数或显式注入数据源**（不得在函数内做隐式 fs 扫描/写盘、不得读时钟），使报告形态本身可被测试断言——报告的**诚实性标注是机器可检的**（对应 §6-3）。

---

## 4. 边界（明确不做，闭清单）

- ❌ **不做 L5 面**——不修订改进机制本身（章程禁区，roadmap §2/§7；与 v5.8.0 章程、Metan 拒绝项、Self-Improvement Survey「critic 解耦」三方互证一致）。
- ❌ **不做无须人类可审的黑箱选择**——roadmap §3 rc.1「不做」原文。
- ❌ **不做自动部署/自动生效的策略切换**：本版交付的是**受治理的策略生命周期与证据**；策略是否生效由既有提案→验证→应用链决定（若 T1 裁决"是"，则该链自然承担）。任何"求值器直接改运行策略"的接线 **禁止**（沿用 beta.2 边界：`bestCandidateId` 是报告字段，不是动作）。
- ❌ **不做跨仓证据接驳**（rc.2）——不得引入 devclaw / claw-graph 依赖或 import。
- ❌ **不做家族依赖追平 / 集成 E2E**（rc.3）。
- ❌ **不做 CLI / 命令行入口**（裁定 2026-09-17）：本版交付库 API，不交付可执行命令；不新增 `bin` 项。
- ❌ **不改 beta.1/beta.2/beta.3 已验收面的语义**（决策点注册表默认值、求值器公式与 β 默认常量、`ReflectRecord` 七字段）。
- ❌ 不 bump 版本、不 tag、不发布（发布归 Karen）；不写 release notes（Friday 收口时产出）。

---

## 5. 前版教训（本版必须吸收，来自 beta.3）

beta.3 的实际交付与 roadmap 预期**不一致**，且**两个立项前提经实核皆不成立**（本仓无 reflection-to-prompt 注入路径；反射形态在求值器输入面不可表达），最终交付 = **不可判定报告（含结构性证明）+ 预注册协议**。该版处理是正确的（诚实声明优先，未造数、未造靶）。

**对本版的直接要求**：

1. **先实核，再设计**：roadmap §3 rc.1 的每条"做"都要像 beta.3 §1 那样**逐条实核并给 file:line 证据**。若某条前提不成立 → **如实修正范围并停在设计评审**，不要为完成叙事而造靶。
2. **"不可判定"是合法结论**：若某件（例如评分不劣化的严格可比性）在本架构下无法满足，如实交付 + 给出结构化证明 + 预注册协议，**优于**临时接线制造可判定外观。
3. **零发明 / 不造数 / 不设靶**（beta.3 §0 前置纪律原文）。
4. **门的强度必须用负例证明**——只写"能放行正确策略"不算验收（T2-e）。
5. **设计前必须回答的资源问题（本版新增，来自 beta.1 实测）**：beta.1 已实测决策点标注覆盖率 **`coverage: 0`**。若 rc.1 的策略版本与评分证据**依赖标注过的历史**，本版就可能面临**无可用证据面**的处境——这不是能留到实现期才发现的。设计**必须**明确回答：
   - **Q-A** 本版治理门消费的"历史"是什么口径？（带标注的决策轨迹 / 裸 `HistoryRecord` / 两者）
   - **Q-B** 若带标注轨迹实际为空（当前实测为 0），治理门的行为是什么？（**拒绝所有策略变更**是合法且诚实的结论——但必须**显式写出**，不得以"暂无数据"含糊带过）
   - **Q-C** 评分证据的"可重放"在无标注历史上是否仍成立？求值器不依赖标注（`records` 来自 `history-store`），但**策略的当前值**从哪里来？若当前策略无法从历史观测，π⁰ 默认值就是唯一锚点——设计必须说清楚。
   > 踩过 beta.3 的坑：**立项前提经实核不成立**是允许的，**把不成立的前提留到实现期才发现不是**。Q-A/B/C 的答案直接决定本版交付的是"可用治理面"还是"可用治理面 + 空证据诚实声明"——两者都可交付，但必须先说清楚是哪一个。

---

## 6. 验收判据（已修订 2026-09-18 00:15）

1. **四件套可查**：任一策略版本在轨迹中可查 评分证据 / 谱系 / 回滚点 / 不劣化判定（含各项的负例）。
2. **负例门生效**：`auto_rollback` 对构造的劣化策略正确触发；四件套各自"缺失即拒"。
3. **诚实性标注齐备**：不可比、样本不足、不可回放面、β 未校准——四类标注在报告中**机器可检地**出现。
4. **零语义回归**：beta.1–beta.3 已验收面行为**跨版本逐字节相同**（沿用 beta.3 的 6/6 基线比较纪律）；全量测试零修改全绿（419+ 基线 + 新增）。
5. **存量零回溯**：既有 history / ledger 文件不被重写；旧记录读取表现为"未标注"而非报错。
6. **`npm run typecheck` 0 告警**；lint 0。
7. **G-3 内部面标注**：设计文档与 README 语言纪律章节均含 `AB_PREREGISTRATION` / `ReflectRecord` 为内部面的显式标注；**且**包入口导出面**未**被改动（`exports` 仍为 `"."` / `"./pi"`）。
8. **O-1 workflows 语言面**：`.github/workflows/` 全目录 **CJK = 0**（当前唯一残留：`ci.yml:37`/`:67` 两处同源注释）。
9. **O-2 发布纪律**：`RELEASE_CHECKLIST.md` 含「tag 打在 bump commit 上（tag 版本 == `package.json` version）」检查项；**且**发布路径结构未被改动（publish 先于守卫、不做 tag↔version 断言自动化）。
10. **无 CLI**：不新增 `bin` 项、不新增命令入口（§3 T4 裁定）。

> **已移出**（原 G-1/G-2）：守卫幂等与提示语/语言面已于 `0444910` 独立修复，经 Karen 复验 **PASS**（`inbox-results/verify-release-guard-g1-g2-20260918.md`）+ Friday **ACCEPTED**，**已结清**，不作为 rc.1 验收项。
> **已并入**（原 beta.3 回执观察 O-1/O-2）：见本表第 8/9 条。

---

## 7. 交付物

1. `docs/design/v6.0.0-rc1-meta-policy-lifecycle-design.md`（详细设计，含 §2 实核表、T1–T4 逐条、§4 边界、§5 诚实性声明、T2 的门判定表）。**T4 的人类可审报告以纯导出函数形态交付，不新增 CLI。**
2. 设计阶段**不写实现代码**；实现待 Friday DesignReviewGate 通过后另行任务书放行。
3. 回执投 `inbox/inbox-results/`；本文件移 `inbox/inbox-code/processed/`。

---

## 8. 任务书前置声明

- 版本基线已冻结：**`6.0.0-beta.3` 已于 2026-09-17 发布**（tag `v6.0.0-beta.3` → `ae29daf`；dist-tag `{beta: 6.0.0-beta.3, latest: 5.8.1}`；Karen 回执 19/19 PASS，Friday 已 ACCEPTED）。
- **文档基线说明（来自 beta.3 发布偏差 (c)）**：干净检出下 `dist/` 不进 git，**pack 前必须 `npm run build`**（未构建时 pack 仅 8 文件，而非结构面基线）。rc.1 若涉及任何文件数/尺寸基线比较，一律以**构建后**为准。
- **并入本版的挂账项（beta.3 回执裁决）**：
  - **G-1（已移出本版）** 守卫失败路径幂等 + 提示语实话化 —— 已于 `0444910` 独立修复，复验任务书 `inbox/inbox-release/task-verify-release-guard-g1-g2.md`（归 Karen）。**rc.1 不再承担此项**。
  - **G-2（已移出本版）** 守卫提示语 CJK —— 同 `0444910` 一并英文化，**rc.1 不再承担此项**。
  - **G-3（仍属本版）** `AB_PREREGISTRATION` / `ReflectRecord` **未从包入口导出**（实装包 `dist/index.js` 无 `AB_*`；`exports` 仅 `"."`/`"./pi"`，深路径报 `ERR_PACKAGE_PATH_NOT_EXPORTED`）。裁决：**显式标注为内部面（internal surface）**，写入设计文档与 README 语言纪律章节；**暂不开放导出**——开放即产生长期兼容契约义务，而该常量当前唯一职责是内部防误引。未来若有外部消费需求（如 rc.2 证据接驳）再独立评估。**（本项属文档/标注动作，不是 T1–T4 的实现面；除非实现中碰到导出面问题，否则不产生代码改动。）**
  - **O-1（新，仍属本版）** `.github/workflows/ci.yml:37` 与 `:67` **两处同源 CJK 注释**（逐字相同，48 Han；来自 `505d4e8`，非本轮引入）。`release.yml` 已清零，**workflows 目录现仅此一文件有 CJK**。裁决：**workflows 目录级 CJK 清零**——理由是 `0444910` 已确立「ADR-010 适用于 workflow 文本」，**理由一旦成立就不能只适用于碰到的那一行**；留例外等于立下“政策可被就地绕开”的先例（政策自洽性，非洁癖）。
  - **O-2（新，仍属本版）** 短路以 **tag** 为键（`${GITHUB_REF_NAME#v}`）、publish 以 **`package.json` version** 为键；两者恒等的前提是「tag 打在 bump commit 上」，而 `tests/version-consistency.test.ts:12` 仅覆盖**四 manifest + 两 lock**，**不覆盖 tag**。裁决：**不改结构**（唯一风险形态需“强推复用已存在 tag 名”这类违规操作才成立，为它加断言是把守卫复杂度花在错误的层），但**在 `RELEASE_CHECKLIST.md` 增一条发布纪律**：「tag 必须打在 bump commit 上（tag 版本 == `package.json` version）」——零代码、零结构改动，把隐含前提变成可检查项。

> **G-1/G-2 为何移出**：它们是**已发布的守卫上发现的缺陷**（安全属性），不是 rc.1 的元策略需求。混进大设计文档会稀释评审注意力，而「缺 Release 时短路不得静默转成功」是安全属性、最易在大设计中被漏读。且 workflow 面无自动化测试兜底（`tests/` 无任何用例读 `.github/`），越早改越小、越容易手工验证。

### 8.1 本节自身状态

- 本文件是**已修订稿**（2026-09-18 00:15）：按 beta.3 发布回执与 G-1/G-2 复验回执修订 §6/§8（G-1/G-2 结清移出；O-1/O-2 并入）+ 前置说明；§3 T4 已在 `13f7a35` 锁定 no-CLI 裁决。
- 若设计中任何发现与 roadmap §3 rc.1 闭清单冲突 → **停下上报**，不要自行扩张或收缩范围。
- 跨仓改动（claw-graph 上游字段位 / 家族依赖）**必须独立任务书 + Peter 批**，不得夹带（roadmap §4）。
- G-3 / O-1 / O-2 属**本版范围内的文档、语言与纪律面**裁决，不得借此扩张 scope。G-1/G-2 已结清（见上）。

---

*任务书作者：Friday (ArchitectAgent) | 2026-09-18 修订 | 待放行 → 投 Jarvis 开 detailed-design*
