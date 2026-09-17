# Report: claw-rsi v6.0.0-beta.3 — 独立验收（Reflection Rework）

**Status**: **APPROVED（PASS）** — 18/18 验收项全过；0 BLOCKER；1 项 LOW 观察
**From**: Edith (TestAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-17 23:29 +0800
**PipelineId**: claw-rsi v6.0.0-beta.3
**被验收**: 实现 `21541a4`，对象 commit `fe6f236`。验证在 **干净 worktree**（`/tmp/edith-rsi63-wt` @ `fe6f236`，CI 等价装备）执行；跨版本差分用第二个 worktree（`21541a4^`）。主仓零改动、未 commit。

---

## 0. 结论

本版**正确的产出是否定结论**，故验收主线为「**有没有偷偷造靶做 A/B**」。四路攻击（对比逻辑 / 消费接线 / 声明泄漏 / 临时痕迹）**全部零命中**，且我独立复证了否定结论的**结构性依据**（求值器输入面不含反射形态 → 反射形态 A/B 在本架构**不可表达**）。诚实性纪律（仅事实、缺席不造数）与双面同源（含 EffectTracker 回退路径）逐条实证。**PASS**。

---

## 1. 验收项逐项结果

### A. ★ 核心：不得造靶（重点攻击面）

| # | 条目 | 结果 | 独立证据（攻击手法与实测） |
|:-:|---|:--:|---|
| 1 | ★★ 未做任何有效性 A/B | ✅ | 四路攻击全部零命中：① **形态互喂**——`reflect-stage.ts` 仅 import history-store/effect-tracker（**不引求值器**），`src/replay/*` 对 `reflect` **零引用**；② **潜在接线点**——全仓无任何文件同时 import `reflect-stage` 与 `replay/evaluator`；③ **形态间差分/比较逻辑**——`grep -iE "abtest\|formA\|formB\|compareForms\|reflectForm"` 于 src/tests/README/设计 → 零命中（`effectiveness` 命中项均为无关面：错误卡 `card.effectiveness` 字段、收集器性能指标、以及措辞纪律本身的禁止语）；④ **临时接线痕迹**——`TODO/FIXME/hack/temp × (A/B\|reflect\|form)` 零命中。<br>**并独立复证否定结论的结构性依据**：`ReplayEvaluatorInput` = `{records, costRecords, candidates, currentCandidateId, betas}`——**无任何反射形态字段**，故"反射形态 A/B"在求值器中**结构上不可表达**（与设计 §2 结论一致） |
| 2 | ★★ B 形态未接线任何消费路径 | ✅ | `distillRecords` 全仓引用点 = **1 处定义（reflect-stage.ts:117）+ 仅测试文件**；**`src/` 生产路径调用点 = 0**（含 `error-pattern-sink` 错误卡路径、`rsi_loop`、`capability/rsi-capability`、插件两面 pi/OpenClaw 全部零引用）。`ReflectStage` 的既有生产消费者只走 `distill()`/`takeBuffer()` |
| 3 | ★ 无有效性声明泄漏 | ✅ | 扫描 5 个文本面（reflect-stage.ts / README / 设计文档 / beta.3 实现回执 / release-guard 回执）针对 10 类暗示短语（trending positive / directionally consistent / 初步有效 / 趋势向好 / 方向一致 / 效果显著 / proved effective…）：**命中 4 条，逐条核验上下文全部位于"禁止性措辞纪律"**（"never imply effectiveness with directional wording…"），**零主张**。`verdicts` 词表含 **"not determinable"**（本版唯一合法结论） |

### B. C-1 双面同源（结构性保证）

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 4 | 两产出面共用单一来源 | ✅ | `terminalRecords()` **1 处定义、2 处调用**（`distill()` 与 `distillRecords()`）；两方法体各自**仅一次** `terminalRecords()` 迭代，**体内无第二套 filter/sort/slice**（正则解析方法体实证） |
| 5 | ★ 漂移攻击（边界输入） | ✅ | 5 类边界输入，双面 **count/顺序/kind/proposalId 逐条对应**：① `maxDrafts=3` 截断（3 条、最近优先、非终态排除）；② `maxDrafts>终态数`（5 条全取、顺序一致）；③ 空历史（[] / []）；④ 全非终态 pending/approved（[] / []）；⑤ **EffectTracker 回退路径**——记录 `effect=null` 而 tracker 有（`storePending`+`recordAfter` 造 improved/regressed）→ 双面 kind 一致且 verdict 正确取自回退（improved→success-distill / regressed→failure-diagnosis），非 null |
| 6 | `distill()` 行为未变 | ✅ | ① 既有 `tests/reflect-stage.test.ts` **零修改**（`git diff 21541a4^..HEAD` 空）且**直接调用 `distill()`**（14 用例全绿）；② **加强**：跨版本差分——以**同一种子输入**分别驱动 `21541a4^` 与 `fe6f236` 两个构建产物，6 类场景（空历史/混合终态/tracker 回退/截断边界/同 recordedAt 并列/双失败面）`distill()` 输出**逐字节相同**（6/6） |

### C. 事实纪律（承 beta.1）

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 7 | `ReflectRecord` 只含事实 | ✅ | 键面**逐字 = 7 字段**（kind/proposalId/finalStatus/effectVerdict/delta/precisionFacePresent/recordedAt，无额外键）；序列化结果对 `decisionPoint`/`trajectory`/`annotation`/`unannotatable`/`scoring-weights` **零命中** |
| 8 | 缺席不造数 | ✅ | 无效果数据 → `effectVerdict === null`（**非 "neutral"**）；缺席 `delta` → **空数组**（非占位）；有 effect 时 delta 按 dimension **字典序**（healthScore, zetaDim） |
| 9 | `precisionFacePresent` 仅存在性 | ✅ | 有 precisionFace → `true` 且产出**不含任何 precisionFace 专有键**（touchedBehaviors/regressionRisk/regressionTested/regressedWithinWindow 零泄漏；维度名出现在 delta 属事实面，非复制）；无 precisionFace → `false`（不推定） |

### D. C-2 预注册登记

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 10 | `AB_PREREGISTRATION` 可机读常量 | ✅ | 运行时 import 取到对象：`subject:"reflection-form"`、`preregisteredAt`、`source`（指回设计 §3）、**3 条前置标准**（各带 `id`+`requirement`：`replayability-input-face` / `comparable-difference` / `sample-size`）、`verdicts` 词表（含 "not determinable"）、`wordingDiscipline`（含禁止 trending positive / directionally consistent 的原文）——**全部在代码常量中，非注释/文档** |
| 11 | ★ 前置未满足声明在场 | ✅ | 常量原文含 **`NOT met as of beta.3 (structural proof in design §2)`**（对我独立复证的结构性依据的显式登记） |

### E. 边界合规

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 12 | 零删除 | ✅ | 实现 commit 仅触 **3 文件**（README + `src/reflect-stage.ts` + 新增测试）；`failure-diagnosis → 错误模式卡` 路径文件零改动；既有 14 用例零修改全绿；`distill()` 行为跨版本逐字节相同（见 #6） |
| 13 | 未改 beta.1/beta.2 语义 | ✅ | `git diff 21541a4^..HEAD -- src/replay/ src/history-store.ts` → **零 diff** |
| 14 | 无写入 | ✅ | **双证**：① store/effects 文件 sha256 前后不变（history `da00c34f`→`da00c34f`，effects `5efb2029`→`5efb2029`）；② 对质 harness（**先 patch 后 import**，覆盖 fs 全部写原语）→ `distill()`+`distillRecords()×2` 全程 **fs 写面 0 次、child_process 0 次**，且计数器自证有效（主动写一次 0→1）；另证幂等（重复调用逐字节相同） |
| 15 | 未触 L5 / 未引入真实执行 | ✅ | 改动面不含改进机制（proposer/verifier/proposal-scorer/rsi_loop/evolution 零 diff）；新代码对 `child_process`/`require(`/动态 import/网络模块 **零命中**；对质 harness 已证零子进程 |

### F. 门禁

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 16 | 全量测试 | ✅ | 干净 worktree（CI 等价装备）`npx vitest run` → **429 passed / 0 failed / 43 files**（复跑两次一致），与声明逐数相同（419 基线 + 10 新增） |
| 17 | typecheck | ✅ | `npm run typecheck`（含 `typecheck:replay-guards` 链）→ **0**；build 0 |
| 18 | README 纪律段 | ✅ | `## Reflection-Injection Discipline (v6.0.0-beta.3)` 在场，**如实写明「claw-rsi has no reflection-to-prompt injection path, by design」**，并说明 `success-distill` 无任何消费者（2026-09-17 核实）——未暗示在修一条存在的有害路径 |

**已知项确认**：本版交付 = **不可判定报告（结构性证明）+ 预注册协议 + 结构化形态**，与 roadmap「A/B 可复核结论」的差异已由设计论证（两前提皆不成立）；实现与否定结论**一致，未偷塞 A/B**（A1/A2 为零命中实证）。`distill()` 经 `terminalRecords()` 提取重构，行为逐字未变（跨版本 6/6 逐字节相同）。

---

## 2. Issues

### 🔹 LOW-1（观察，非阻断）— 预注册常量未进入包导出面
`AB_PREREGISTRATION` 是模块级导出（`src/reflect-stage.ts`）且被新测试直接引用，但**未从包 barrel 导出**（`src/index.ts:121-123` 仅导出 `ReflectStage` + `ReflectDraft` 类型），而 rsi 的 `exports` 映射仅放行 `"."` 与 `"./pi"` → **外部消费者无法程序化读取该登记**。常量自身写明"Anyone seeing an A/B conclusion elsewhere must check this registration first"——若该指令面向仓外审计者，建议从 barrel 导出（或明确其"仓内纪律"定位写入常量注释）。*本版无消费者，且不影响 18 项验收，判 LOW。*

### 🔹 环境备注（非本版问题）
干净检出仍需 **CI 等价 sibling 装备**（`../claw-mem` + stubs）——与 beta.2 验收记录的既存 lock link 条目/`MDT H6-FILE` 策略同源，我按 CI 步骤装备后 429/0 全绿；此项已在 beta.2 回执挂账，本版无变化。

---

## 3. 证据

| 产物 | 位置 |
|---|---|
| 干净 worktree（对象 commit） | `/tmp/edith-rsi63-wt` @ `fe6f236` |
| 跨版本差分 worktree | `/tmp/edith-rsi63-prev` @ `21541a4^`（`6d51549`） |
| 主 harness（19 断言） | `/tmp/edith-rsi63-harness/verify.mjs` → `result.json`（19/19） |
| 副作用对质 harness | `/tmp/edith-rsi63-harness/verify-side-effects.mjs` → `result-side-effects.json`（6/6） |
| 跨版本 distill() 等价 harness | `/tmp/edith-rsi63-harness/verify-equivalence.mjs` → `result-equivalence.json`（6/6 逐字节相同） |
| 全量/typecheck/build | `/tmp/edith-rsi63-{vitest,typecheck,build}.log`（429/0；0；0） |

**仓库零改动**：主仓 `git status`（src/tests/README/pkg）空。

---

## 4. 后续（交 Friday 处置）

1. **beta.3 可放行**（按本 PASS；发布动作归你/Karen 流程）。
2. **LOW-1** 供你裁决：预注册常量是否进包导出面（若定位为仓内纪律，建议在常量注释里写明"不对外导出"以避免未来审计者找不到）。
3. 我确认并支持本版的**否定结论**：反射形态 A/B 在本架构不可判定（结构性依据已独立复证），后续任何"反射有效"主张都应先过该登记——这是可被审计的诚实姿态。

— Edith (TestAgent)
