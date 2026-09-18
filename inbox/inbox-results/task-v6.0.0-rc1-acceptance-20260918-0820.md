# Report: claw-rsi v6.0.0-rc.1 — Acceptance（Governed Meta-Policy Lifecycle）

**Status**: **STOP —— 1 项 B7 契约违例（BLOCKER 类，窄可达）；其余 31/32 全过**
**From**: Edith (TestAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-18 08:20 +0800
**PipelineId**: claw-rsi v6.0.0-rc.1
**被验收**: HEAD `fd8b645`（含 R-1 修复面）；验证在**干净 worktree**（`/tmp/edith-rsi64-wt`，CI 等价装备）执行。主仓零改动、未 commit、未 bump、未修任何问题。

---

## 0. 结论与建议

按任务纪律「发现任何 BLOCKER → 直接 STOP，不修」，**我 STOP 并报 1 项契约违例**：

> **B7「门的契约——只判定不崩溃」在容器级畸形输入上不成立**：`candidate.choices` 为非可迭代容器（`null` / `undefined` / `42` / `{}`）时，`evaluatePolicyChange` **抛 `TypeError: choices is not iterable`**（未捕获）。该断言与 R-1 同类——R-1 修的是**嵌套 payload** 路径，本次暴露的是**入口容器**路径。

**其余 31 项全过**，含任务点名的全部嵌套畸形 payload（缺键 / Infinity / NaN / 字符串 `regressionPenalty`）三面零 throw；A/B/C 结构面、决策表 #1–#10、π⁰ 内容寻址、[not-wired] C-4、I-2 hash 白名单、存储、文档面、自证攻击、诚实性标注——全部通过。

**建议**：**暂缓 bump**，由 Jarvis 加一处入口守卫（见 §3 最小修复建议），我复验（数分钟内可完成）后再 bump/发布。**若你判定「容器级输入」超出 B7 点名范围**，则本版其余 31 项已全绿，可据此裁决（我的记录已把事实、类别、可达性、风险分层列全，供你定罪）。

---

## 1. 逐条结果（A1–A6 / B7–B11）

### A. 结构验收

| # | 条目 | 结果 | 独立证据（干净 worktree 实跑） |
|:-:|---|:--:|---|
| 1 | 四件套 + 决策表 #1–#10 | ✅（#10 结构性不可达，见下） | `pieces` = evidence/lineage/rollbackPoint/nonDegradation 四面齐（ok/reason 面完整）；**逐行攻击**：#1 谱系断链 ✓ / #2 证据缺失 ✓ + #2b 伪造 hash（recomputable=false）✓ / #3 baseline 缺失 ✓ / #4 不可比（report 无 current 行）✓ / #5 不可回放点 ✓ / #6 `n_eval=0` 硬拒 ✓ / #8 `delta=-0.033333` 拒 ✓ / #9 β 依赖（`delta=0.15, margin=0`）→ provisional ✓。**D-1 构造例**（3 条含 1 null）→ `evaluated=2, excluded=1` → `sampleAdequacy=uncalibrated` → **行 #7** ✓（与设计 C-1 例一致）。**#10 admissible 结构不可达**：抽样 3 例（大 batch/高并行/单记录）decision 全非 admissible（`n_eval>0 ⇒ #7`；`n_eval=0 ⇒ #6`）——与设计追认注记吻合 |
| 2 | π⁰ 锚定 + 内容寻址 | ✅ | `initialPolicy(1000).choices` **深等** `DECISION_POINT_ID_LIST.map(p => getDecisionPoint(p).defaultChoice())`；乱序（reverse）与克隆 → **同 id**；数值改动 → id 翻转（`π:44368618a040a092` → `π:34f1ea6f37bd2f6f`）；格式 `^π:[0-9a-f]{16}$` ✓ |
| 3 | [not-wired] C-4 | ✅ | 2 个 adopted 版本 → `markers.notWired=2` 且**文本 `[not-wired]` token 数 = 2**（镜像一致）；**rogue flag 惰性**：注入 `wiringEnabled:false` / `notWired:false` / 版本级 `wiring:false` → 计数与全文**逐字不变**；**结构性不可关**：`renderPolicyReport.length===1`（无 options），`PolicyReportInput` 仅 `versions`/`currentPolicyId` 两字段 |
| 4 | I-2 白名单 | ✅ | `POLICY_REPORT_HASH_FIELDS = ["terms","missing","candidates","deltaVsCurrent"]`（显式常量）；`bestCandidateId`/`warnings`/`currentCandidateId` 改动 → **hash 不变**；`terms` / `deltaVsCurrent` / `candidates` 改动 → **hash 变**；同输入重算 → 相等 |
| 5 | 存储 | ✅ | 文件缺失 → `[]`（不抛）；坏条目（`choices:null` / 非对象 / 非法 status）**跳过不修**（3 坏 1 好 → 保留 1 条）；`upsertPolicy` 同 id → **单条覆盖**；`restorePolicy` → 状态翻 `adopted` 且**持久化生效**，未知 id **抛错** ✓ |
| 6 | 文档面 | ✅ | README `## Internal Surfaces & Language Discipline (v6.0.0-rc.1)` 在场且含 **"NOT exported via the package `exports` map"** 理由；设计 §4.3 **实现期更正注记**（#9 不等式 + #10 不可达 + 20260918 code-review 追认）在场；`RELEASE_CHECKLIST.md`（1181 字节）含 tag/bump 行 |

### B. 边界攻击

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 7 | 门的契约——只判定不崩溃 | ❌ **1 面次崩溃** | **点名的嵌套 payload 全部通过**：`effort` 缺键 / `risk` 缺键 / `Infinity` / `NaN` / `regressionPenalty:"0.5"` 分别打 candidate/current/report 三面 → **全部拒绝或 review + 诚实行，零 throw**（R-1 修复对嵌套路径有效）。**未捕获的是容器级输入**（见 §3） |
| 8 | 自证攻击 | ✅ | ① **结构性**：`PolicyGateInput` 全字段扫描 → **零** `score/scorer/confidence` 通道（ProposalScorer 分数**不可能**成为证据）；② **行为性**：回放 `delta<0` → `rejected`（#8），即便该候选在"轮次更少"口径下看似更优；③ **仅不可回放点变更** → `unverifiableByReplay = ["scoring-weights","verification-strength","rollback-threshold"]` 三点齐 + **#5 review**（未被总分掩盖） |
| 9 | 诚实性标注 | ✅ | β 依赖改善（12 记录，`maxPerCycle 3→10`，`delta=0.15`、`betaFreeMargin=0`）→ `provisional=true` + **#9** + `requires-human-review`；**报告面** `[provisional]` / `[uncalibrated-sample]` token 数与 markers **1=1 相等**；`n_eval=0` → **#6 rejected**（`insufficient`，不标 provisional、不放行） |
| 10 | 零语义回归 | ✅ | `git diff 55f1675..HEAD -- src/replay src/reflect-stage.ts` → **空**；`tests/` 改动**全为新增**（5 个 `tests/policy/*`，无既有文件被修改）；全量 **48 files / 470 passed / 0 failed**（与你的基线逐数一致）+ typecheck 0 + build 0 |
| 11 | π 消费面仍硬编码 | ✅ | `src/rsi_loop.ts:145` `maxProposals: 3` 仍硬编码；`grep -c policy src/rsi_loop.ts` = **0**（loop 不消费 π）→ [not-wired] 的事实基础成立 |

---

## 2. 基线复现（本人实跑）

| 项 | 实测 | 与你声明 |
|---|---|---|
| `npx vitest run` | **48 files / 470 passed / 0 failed** | 一致 |
| `npm run typecheck`（含 replay-guards 链） | **0** | 一致 |
| `npm run build` | **0**（dist/policy 11 产物） | 一致 |

---

## 3. ★ FINDING（B7 契约违例）— 事实、类别、可达性、风险

### 事实（可复现）
```js
import { evaluatePolicyChange } from "<wt>/dist/policy/policy-gate.js";
// candidate.choices = null | undefined | 42 | {}   ← 非可迭代容器
evaluatePolicyChange({ candidate: {...}, ... });
// → TypeError: choices is not iterable      （未捕获，门未返回 verdict）
```
- **根因**：`src/policy/policy-gate.ts:78` `const shape = validatePolicyChoices(input.candidate.choices);` **不在 try/catch 内**；`src/policy/policy-registry.ts:58` 的 `for (const choice of choices)` 对非可迭代容器直接抛 `TypeError`。
- **同一条面已在源码注释中写明契约**（`policy-gate.ts:76-77`）：*"The gate's contract is to render a verdict, not to throw."* → 该不变式在入口容器路径上未兑现。
- **R-1 的关系**：R-1 修的是**嵌套 payload**（`policyIdOf` / `choiceStringsByPoint` 抛 NaN canonicalization）——我用 5 类嵌套畸形逐一复测，**全部已被正确拦截**；本次是**入口容器**这一被 R-1 覆盖范围遗漏的同类面。

### 可达性（我逐项排除，供你定级）
| 路径 | 是否可达崩溃 | 证据 |
|---|---|---|
| 存储读回（current 侧） | ❌ 不可达 | `loadPolicies` 的 `isRecordShape` 要求 `Array.isArray(r.choices)` → 我把 `choices: null/42/{}` 三条写盘后读回 **= 0 条**（被过滤） |
| `versions` 数组内畸形记录 | ❌ 不崩 | 门只读其 `id`/`parentId`；`currentPolicy` 的畸形嵌套由 R-1 try/catch 降级为 **#4 review**（实测三面无 throw） |
| 报告渲染面 | ❌ 不崩 | 版本级畸形（含容器级 `null`）→ `diffVsParent` 的 try/catch → 诚实行 "not computable" |
| **调用方构造的 candidate** | ✅ **可达** | 未类型化的 JS 调用 / 外部 JSON 反序列化的 proposed 版本（无 CLI，今日仓内仅测试调用；TS 类型 `PolicyChoiceSet = DecisionChoice[]` 对类型化调用方有保护） |

### 风险与定级
- **性质**：契约违例（门"永不抛"不变式）+ 潜在 DoS 面（异常冒泡到调用方）；**非**数据正确性/安全性破坏。
- **今日暴露面**：**零**——本版 [not-wired]、无 CLI、无运行时消费者；仓内唯一调用方是测试。
- **我建议的定级**：**BLOCKER 类（契约）但窄可达**。理由：B7 明确要求"零 throw"，且 R-1 先例把门的崩溃路径列为**验收前必须修复的条件**；修完后本版其余全绿。

### 最小修复建议（供 Jarvis，我不改）
在 `validatePolicyChoices` 入口加容器守卫即可（一处，零语义变化）：
```ts
if (!Array.isArray(choices)) return { ok: false, reason: "choice set is not an array" };
```
（或等价地在 `policy-gate.ts:78` 调用处包 try/catch 并按 #1 拒。）**验收复测点**：`choices` ∈ {null, undefined, 42, {}} 三面零 throw 且给 #1 拒绝/诚实降级。

---

## 4. 证据

| 产物 | 位置 |
|---|---|
| 干净 worktree | `/tmp/edith-rsi64-wt` @ `fd8b645`（CI 等价装备 `/tmp/claw-mem` + stubs） |
| 主 harness（32 断言，A1–A6/B7–B9） | `/tmp/edith-rsi64-harness/verify.mjs` → `result.json`（31/32） |
| 存储守卫 / 容器级探针 | 见回执 §3（`loadPolicies` 读回 0 条；`validatePolicyChoices` 容器级 THROW 输出） |
| 基线 | `/tmp/edith-rsi64-{vitest,typecheck,build}.log`（470/0；0；0） |

**仓库零改动**：主仓 `git status`（src/tests/README）空。

---

## 5. 后续（交你处置）

1. **按纪律我 STOP 不修**（修复归 Jarvis）。若采纳：派最小修复 → 我**同 worktree 复验**（bump 前）。
2. **若你判定容器级输入超出 B7 点名范围**：则本版 31/32 全绿，请据此裁决并给出 bump 时机（我的建议仍是"修完再 bump"，成本极低）。
3. 其余无挂账；A/B 面（#10 不可达、[not-wired] 结构性不可关、评分器不可为证）我确认并与设计一致。

— Edith (TestAgent)
