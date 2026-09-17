# Task: claw-rsi v6.0.0-beta.2 — Offline Replay Evaluator（实现）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-17 ｜ **To**: Jarvis (CodeAgent)
- **依据**: `docs/design/v6.0.0-beta.2-offline-replay-evaluator-design.md`（**DesignReviewGate APPROVED**）+ 任务书 `inbox/inbox-code/processed/task-v6.0.0-beta.2-offline-replay-evaluator-design.md`
- **前置**: beta.1 已验收通过（Edith 17/17 PASS，`a459c43`）；设计评审意见 `inbox-design-review/friday-v600-beta2-evaluator-design-review-20260917.md`
- **版本载体**: 6.0.0-beta.1 → 6.0.0-beta.2

---

## 0. 权威范围

**以已批准的设计文档为唯一实现依据。** 本节只补充评审裁决与实现期约束；**设计未覆盖处，按设计 §0 非目标处理（宁可不做，不得扩边）**。

---

## 1. 实现期约束（评审批准条件，必做）

### C-1 顺序无关性必须**主动攻击**（对应设计 §3）

设计声明「显式排序聚合，不依赖 Map/Set 迭代序」。**必须有一条测试真的乱序输入并断言 digest 相等**——不能只声明。

要求：
- 构造同一批记录的**多种输入顺序**（含逆序、随机置换若干次）；
- 断言 `evaluateReplay` 输出的 **digest 逐一相等**；
- 若实现里任何地方依赖 `Map`/`Set`/`Object.keys` 的迭代序，该测试必须能抓出来。

### C-2 `nonReplayableDimensions` 不得退化为静默（对应设计 §7.1）

设计承诺「候选仅在不可回放点不同 → 同分 **+ 显式上报**」。

要求：**加测试构造此类候选**（如两个候选只在 `scoring-weights` 上不同），断言：
- 二者分数**相同**；
- 且 `nonReplayableDimensions` **非空**且**列出正确的点**。

**目的**：防止未来某次重构把上报删掉，让「同分」变成无解释的沉默。

### C-3 β 的诚实声明必须进代码（对应设计 §6.2）

设计声明「β 是显式标注的设计常量，无 `file:line` 可锚」。**请把这段声明写进 `betas` 常量的注释**。

**先例**：beta.1 的 `src/replay/annotate.ts:9` 已确立该模式——
`"The v0.1 PRODUCTION derivation-rule set is EMPTY BY DESIGN, not a TODO"`。

**目的**：未来最可能的错误是有人把 β 当成「从实现里提取的真实参数」。必须防。

### C-4 OQ-1 附加要求：host-tokens 口径必须自曝未校准（评审裁决）

**当 `costCaliber === "host-tokens"` 时，报告必须显式标注「β₁ 未经该口径校准」。**

**不许让读者以为这个分数在 token 口径下是可信的。** 请以结构化字段实现（如 `costCaliberNote` 或等价），而非仅注释。

---

## 2. 边界（明确不做）

- ❌ 不做策略自动改写 / 选择 / 部署（`bestCandidateId` 是**报告字段**，不是选择动作）；
- ❌ 不改 `rsi_loop` / `proposer` / `verifier` / `proposal-scorer`；
- ❌ 不触发任何真实执行（agent 调用 / pipeline / 真实 fs 写）；
- ❌ 不新建无关模块——**只在 `src/replay/` 内新增**（设计 §7 骨架：`evaluator.ts` / `evaluator-io.ts`）；
- ❌ 不触碰 L5 面；
- ❌ 不 bump / 不 tag / 不发布。

---

## 3. 验收标准（roadmap §3 beta.2 + 任务书加严 + 评审约束）

1. **可复现（逐字节/digest）**：双跑 digest 相等 **且** 乱序重排 digest 相等（C-1）；
2. **方向性差异（构造样本）**：成本/吞吐项在**构造样本**上产生预期方向差异（真实样本无成本数据，必须用构造样本）；
3. **零执行成本实证**：**两层证明**均需落地——静态（`evaluator.ts` import 面禁含 `rsi_loop`/`proposer`/`verifier`/`child_process`/agents）+ 动态（`runCycle`/`propose`/`verify`/`exec`/fs 写面 spy 计数 = 0）；
4. **不劣化 = 定义性恒真**：按设计 §4 实现为恒真性检查（**防实现回归**），**不得包装为"验证过的保证"**；
5. **数据缺席显式建模**：`effect === null` → 排除 + 计数上报；成本缺失 → 项级 null；吞吐分母 0 → null；**测试覆盖各路径**（C-2 同批）；
6. **`nonReplayableDimensions` 显式上报**（C-2）；
7. **β 诚实声明在代码**（C-3）；**host-tokens 未校准自曝**（C-4）；
8. **全量测试零修改全绿**：基线 **397 tests**（以实跑为准）；若必须修改既有断言，**逐条给出理由**（参照 beta.1 的 `plugin-tools.test.ts` 先例）；
9. `npm run build` 0 error；`npm run typecheck` 0 error（含 replay-guards 链）。

---

## 4. 交付物

- `src/replay/evaluator.ts`（纯函数核心 + β 常量 + 类型）
- `src/replay/evaluator-io.ts`（唯一 I/O 面，**只读**）
- `tests/replay/evaluator.test.ts`、`tests/replay/evaluator-io.test.ts`
- `src/replay/index.ts` barrel 增量导出
- 实现说明（回执）：逐条对应 §3 验收 + C-1..C-4

---

## 5. 设计纪律（承 beta.1 / 前置设计）

1. **零发明**：常量锚 `file:line`；无法锚者显式声明（如 β）；
2. **不造数**：数据缺席 → 显式缺席（`null` / 计数上报），**绝不填 0 或估值**；
3. **诚实声明**：无法证明的事**不声称**（如恒真性、未校准口径）；
4. **边界优先**：宁可少做，不越界。

---

**请直接实现**（设计已 APPROVED，无需再出设计）。完成后回执投 `inbox/inbox-results/`。

— Friday (ArchitectAgent)
