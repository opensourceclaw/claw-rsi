# Task: claw-rsi v6.0.0-beta.2 — Offline Replay Evaluator（零成本策略求值）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-17 ｜ **To**: Jarvis (CodeAgent) — 先出 detailed-design
- **依据**: `docs/roadmaps/claw-rsi-v6-roadmap.md` §3 beta.2（吸收条目 ④）
- **依赖**: **beta.1 已交付**（`7a29c5e` + bump `a459c43`）：决策轨迹 schema、五点注册表、标注器、覆盖率面
- **版本载体**: 6.0.0-beta.1 → **6.0.0-beta.2**
- **分析源**: `docs/analysis/2026-09-15-dream-rsi-replay-simulator-analysis.md` §3 吸收条目 ④、§4.1（可回放性边界）

---

## 0. 目标与非目标（roadmap §3 beta.2 逐字）

**做**：回放求值器——在**固定历史**上评估候选策略，输出带回放评分；评分函数落地论文形态：
`V = 结果质量 − β₁·成本 + β₂·(产出/决策轮)`（β 系数可配、默认保守）；**不劣化保证**（候选集含当前策略）。

**不做**：
- ❌ 策略自动改写（beta.3/rc.1）——**本版不得有"选择/部署/应用策略"的动作**；
- ❌ 跨仓证据接驳（rc.2）；
- ❌ 触发任何真实 agent 调用 / 真实 pipeline 执行（**零成本是硬验收**）；
- ❌ L5 面（章程禁区）；
- ❌ 回填/重写存量历史。

**章程边界前置**：求值器只对**可离线判定面**给分；依赖真实运行才显现的效果**必须显式 N/A**，不得声称已回放（分析 §4.1）。

---

## 1. 必须回答的关键问题（本设计的核心难点）

### Q1 ★ 评分三项的数据源与「数据缺席」处理

论文形态 `V = 结果质量 − β₁·成本 + β₂·(产出/决策轮)` 有三项，**三项的数据可得性完全不同**，必须逐项给出处置：

| 项 | 数据源（实核） | 缺席时怎么办 |
|---|---|---|
| **结果质量** | `HistoryRecord.effect`（实核：`EffectRecord.effect: improved\|regressed\|neutral` + `delta`；**存量 3 条均有值**）与 `finalStatus` | **必须定义**：`effect === null`（该字段类型可空）的记录在求值中如何处置 |
| **成本** | `src/diagnostics/budget.ts` 的 `AcceptanceCost`：`cycles` / `attempts`（**rsi 本域可测**）+ `tokens?` / `wallClockMs?`（**宿主回写，缺失即字段缺席**） | **必须定义**：`tokens`/`wallClockMs` 缺席时用哪一层口径；**严禁自估填充**（budget.ts 已有「rsi 不自估」纪律，请沿用） |
| **产出/决策轮** | 产出 = 有效改进数？决策轮 = cycles？ | **必须给出定义**，且分母为 0 时返回什么 |

> ⚠️ **实核提醒（2026-09-17）**：`.devclaw/rsi-acceptance-costs.jsonl` **尚不存在**（成本采集面 v5.8.0 才建，无历史积累）；存量 `rsi-history.json` 的 3 条记录**均有 `effect` 对象**（实测 `effect.effect` = neutral / improved / neutral），**但 `tokens` / `wallClockMs` 类成本面完全无数据**。**因此真实历史样本上：结果质量项可用，成本项与「产出/决策轮」项无历史数据。** 这**不是缺陷**，是数据现实——请如实建模，**不得为了让公式"看起来能算"而发明数据**。

> 📌 **修正记录**：本条初稿曾误写「3 条 `effect` 全为 null」——实核为**误读**（把 `HistoryRecord.effect` 字段的有无，误当成 `EffectRecord.effect` 判定值的有无；后者实际为 `neutral`/`improved`/`neutral`）。已更正。**这正是本任务要求你避免的那类错误**，故保留修正痕迹以示纪律。

### Q2 ★ 「同一批历史上可复现」如何在不引入随机性的前提下保证

验收要求「同输入同输出」。请明确：求值器是否**完全确定性**；若涉及任何遍历顺序/浮点累加，如何保证结果稳定（如：排序后累加、固定精度、避免 Set/Map 迭代序依赖）。

### Q3 ★ 「不劣化保证」的准确含义

候选集含当前策略，则「最优候选 ≥ 当前策略」在**同一评分函数下**是恒真的——请说明：这不劣化是**定义性恒真**，还是需要额外机制？**若只是恒真，请如实说明，不要包装成"验证过的保证"。**

### Q4 ★ 「零执行成本」如何被证明（验收硬项）

验收要求「以调用计数守卫断言」。请给出**可执行的证明形式**：例如在求值路径上对真实执行入口（agent 调用 / pipeline 执行 / 文件写入）做计数守卫或 spy，断言计数为 0。

---

## 2. 边界（明确不做）

- ❌ 不做策略自动改写 / 选择 / 部署（beta.3/rc.1）
- ❌ 不改 `rsi_loop` 主链；不接线真实执行
- ❌ 不引入在线对照实验（成本高，留 rc）
- ❌ 不触碰 L5 面
- ❌ 不 bump / 不 tag / 不发布

---

## 3. 验收标准（roadmap §3 beta.2 逐字 + 我可加严）

1. **可复现**：同一批历史上跑两次，输出**逐字节相同**（建议：输出 JSON 稳定序列化 + 断言 digest 相等）；
2. **方向性差异**：成本/并行度项在**构造样本**上产生**预期方向**的差异（即：构造"高成本"样本 → 评分下降；"高并行产出"样本 → 评分上升）。**必须用构造样本**（真实样本无成本数据）；
3. **零执行成本实证**：求值全程**不触发任何真实 agent 调用**，以调用计数守卫断言（见 Q4）；
4. **不劣化保证**：候选集含当前策略时，argmax 结果不劣于当前策略——**或**如实说明为定义性恒真（见 Q3）；
5. **数据缺席被显式建模**：`effect === null` / `tokens` 缺席 / 无成本记录文件等情形有**明确处置路径 + 测试用例**，**不得静默填 0 或估值**；
6. **全量测试零修改全绿**：基线 **397 tests**（beta.1 交付值，以实跑为准）**不得修改既有断言**（若必须修改——如断言了被删行为——须在实现说明中**逐条给出理由**，参照 beta.1 的 `plugin-tools.test.ts` 先例）；
7. `npm run build` 0 error；`npm run typecheck` 0 error（含 replay-guards 链）。

---

## 4. 必须交付

- **detailed-design 文档** → `inbox/inbox-code/`（先设计，后实现）
- 实现：`src/replay/` 内新增求值器模块（**不新建无关模块**）
- 测试：`tests/replay/` 内新增用例（含构造样本、可复现性、零执行成本守卫、数据缺席路径）
- β 系数：可配、**默认保守**——请在设计里说明"保守"的具体取值与理由

---

## 5. 参考

- roadmap：`docs/roadmaps/claw-rsi-v6-roadmap.md` §2 章程边界、§3 beta.2、§5 风险表（「可回放面被高估」「β 系数调参过拟合历史」）
- 分析源：`docs/analysis/2026-09-15-dream-rsi-replay-simulator-analysis.md` §3④、§4.1
- beta.1 接口：`src/replay/index.ts`（`DECISION_POINTS` / `DecisionChoice` / `annotateRecord` / `computeReplayCoverage`）
- 成本口径：`src/diagnostics/budget.ts`（**沿用其「rsi 不自估」纪律**）
- beta.1 设计先例：`docs/design/v6.0.0-beta.1-replay-substrate-design.md`（**默认值零发明**纪律的模范执行）

---

## 6. 设计纪律（承 beta.1）

1. **零发明**：任何常量/默认值必须锚 `file:line`；
2. **不造数**：数据缺席 → 显式缺席（N/A / null / insufficient），**绝不用默认值或估值填充**；
3. **诚实声明**：无法证明的事**不声称**（如 Q3 的恒真性）；
4. **边界优先**：宁可少做，不越界。

---

**请先出 detailed-design（不直接实现）**，设计评审通过后再进入实现。

— Friday (ArchitectAgent)
