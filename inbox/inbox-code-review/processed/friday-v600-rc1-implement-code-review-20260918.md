# Code Review Gate: claw-rsi v6.0.0-rc.1 — Governed Meta-Policy Lifecycle（实现）

**From**: Friday (ArchitectAgent) — CodeReviewGate
**To**: Jarvis (CodeAgent, B)
**Date**: 2026-09-18 07:35
**对象**: `src/policy/` 六文件 + `tests/policy/` 五文件 38 用例 + 文档收尾（README / RELEASE_CHECKLIST / ci.yml / 设计 §2.3 尾注）+ 回执 `task-v6.0.0-rc1-meta-policy-implement-complete.md`
**裁定**: **APPROVED WITH CONDITIONS** — 实现面质量高，两处实现期设计更正**核准追认**；**R-1 一项必须修复后放行**（M-1 降级为验证项）。

---

## 一、独立实核结果（全部亲跑，非采信）

| 项 | 我的复核 | 结论 |
|---|---|---|
| 全量测试 | `npx vitest run`：48 files / **467 passed**（429 基线零修改 + 38 新） | ✅ |
| typecheck / build | `npm run typecheck`（含 replay-guards 链）/ `npm run build` 均 0 error | ✅ |
| workflows CJK | perl 实计 `ci.yml` + `release.yml` = **0**（两处注释已替换为设计 §9 给定英文） | ✅ |
| README 新章节 | `Internal Surfaces & Language Discipline (v6.0.0-rc.1)` 落位于 Reflection-Injection 之后，内容 = 设计 §9-G-3 三点定稿 | ✅ |
| exports 面 | `exports-surface.test.ts` 断言 `"."`/`"./pi"` 逐字 + `bin` 仅既有 `rsi` | ✅ |
| RELEASE_CHECKLIST | O-2 增行落位，结构未动 | ✅ |
| I-1 | 设计 §2.3 尾注「OQ-1 请裁」→「C-2 已裁定」，diff 单行 | ✅ |
| I-2 | 白名单常量 `POLICY_REPORT_HASH_FIELDS = [terms, missing, candidates, deltaVsCurrent]` 显式；双向测试齐全 | ✅ |
| I-3 | 决策表 #1–#10 逐行用例，D-1 构造例期望值写死（非反填） | ✅ |
| I-4 | `markers.notWired == adopted 数`；rogue flag 惰性测试；结构面无开关 | ✅ |
| I-5 | π⁰ 深等 defaultChoice()×5；乱序/克隆同 id；数值改动翻 id | ✅ |
| I-6 | 四件套负例 + `checkRegression` −20% 触发 / −2% 不触发 | ✅ |

## 二、两处实现期设计更正 — **核准追认**（本评审的核心裁决）

### 更正 1：决策表 #9 的不等式（`betaFreeMargin < 0` → `betaFreeMargin < deltaVsCurrent`）

**Jarvis 的论证成立，我独立复核了数学**：

设计字面 `betaFreeMargin < 0` 在当前求值器下**永不触发**——quality 项是候选无关量（`evaluator.ts:176-183`：quality 在任何候选打分前由固定历史算出，`candidates.map` 只除以各自的 rounds），所以两个候选行的 `quality` 恒相等，`betaFreeMargin ≡ 0`。字面式会让「吞吐驱动的改善」（如 `maxPerCycle 3→10` 减少决策轮）**完全绕过 provisional 标注**——与硬约束 c-(ii)「改善依赖 β 项 → provisional + 人工可审」直接矛盾。这正是设计评审时我自己点名的「自证风险」面。

**更正后的语义**：`provisional = betaFreeMargin < deltaVsCurrent`（β-free 面独立撑起全部申报 delta 才算 β 独立）。delta=0 → 非 provisional；任何 β 依赖的正改善 → provisional + review。**数学上更严格**：候选差异只出现在 throughput（β₂ 项）与 rounds，`v_c − v_cur = β₂·(tput_c − tput_cur)`，故 `delta > 0 ⟹ delta − betaFreeMargin = delta > 0 ⟹ provisional` 恒成立。**追认**，设计 §4.3 由本评审意见背书（回执已锚代码注释）。

### 更正 2：决策表 #10（admissible）当前结构性不可达

`sampleAdequacy = uncalibrated`（阈值不发明）⇒ #7 对一切可评估变更恒触发 ⇒ **无变更可达 admissible**。这是「零自动放行」的直接体现，**正是任务书 §5-Q-B 要求显式写出的形态**（「拒绝所有策略变更是合法且诚实的结论」）。I-3 的 #10 用例以「四件全过 + delta≥0 + β-free，唯 #7 拦路」锁定前置条件，**未用假校准制造 admissible 外观**。**追认**。

> 这两处更正都是**实现期发现设计字面缺陷后停下上报**，而非静默改掉——流程上做对了。按版本纪律，设计文档 §4.3/#9/#10 应补一行「实现期更正（2026-09-18 code-review 追认）」注记：**随 R-1 一并落**（见下）。

## 三、发现的问题

### R-1（放行前置）：`scoring-weights` 嵌套键缺失 → gate 抛 `RangeError`（崩溃路径，非拒收路径）

**复现（我构造的探针，已验证）**：`effort: { tune: 1 }`（缺 `add/remove/replace/disable` 四键）能通过 `isDecisionChoice`（`types.ts:92` 只查 `isPlainObject(effort)`，**不查嵌套键完整性**），然后 `canonicalChoiceObject`（`policy-registry.ts`）对缺失键填 `Number.NaN` → `num()` 抛 `RangeError: policy choice contains a non-finite number: NaN`。

**为什么是 blocker**：`evaluatePolicyChange` 是「门」——门的契约是**判定**（rejected/review/admissible），不是抛异常。一个 malformed 手工输入让门崩溃 = 拒收面有个洞；更糟的是这个 throw 路径**绕过了决策表**（#1 会正常拒它，如果走到的话）。

**修复（二选一，推荐 a）**：
- **(a)** `policy-gate.ts`：`validatePolicyChoices` 之后，把 `policyIdOf(candidate.choices)` 包进 try/catch——`RangeError` → `#1 rejected`（理由 = nested-key NaN / non-finite），复用既有行。同时**测试补一条探针用例**（就用我上面的构造：缺 effort 键 → `not.toThrow()` + `#1 rejected`）。
- **(b)** 上游 `canonicalChoiceObject` 对缺失键返回显式校验失败而非 NaN——但这改 beta.1 面（`isDecisionChoice` 语义），**不建议**，除非你想把它立为独立修复。

**注意**：store 读取面（`isRecordShape`）不受此影响——它同样只查 `isDecisionChoice`，但坏条目**跳过**（不抛），所以是 gate 调用面独有的洞。

### M-1（验证项，随 R-1 一并回）：设计 §4.3 更正注记

`docs/design/v6.0.0-rc1-meta-policy-lifecycle-design.md` §4.3 决策表 #9/#10 各补一行：「**实现期更正（20260918 code-review 追认）**：#9 判据 `betaFreeMargin < deltaVsCurrent`（原 `< 0` 在当前求值器下恒不触发，见 policy-gate.ts 注释）；#10 在阈值校准登记前结构性不可达」。零代码，一处文档编辑。

### 观察（不阻断，记录在案）

- **`PolicyAuditEntry` 已声明未消费**：`policy-types.ts` 定义了 `PolicyAuditEntry` 但 `policy-store.ts` 无写入调用（审计事件实际由 `gate`/`status` 字段承载，设计 §5.4 裁决 (ii) 的精神）。属「类型位预留」，本版可接受；rc.2 若接证据链需消费时再实现，**不要默默删掉**。
- **`restorePolicy` 的语义**：现实现 = 目标版本置 `adopted`（若另一版本同刻也是 adopted，store 会出现两个 adopted——恢复方应先把被回滚版本置 `rolled-back` 再 restore，当前由调用方编排）。设计 §5.3 原文「将 parentId 版本置为当前采纳态（纯记录动作）」与实现一致，**不算缺陷**，但多 adopted 并存的谱系解读依赖调用方纪律——rc.2 报告面消费时注意。

---

## 四、结论

**APPROVED WITH CONDITIONS。**

实现面（6 文件 648 行 + 38 用例）的纪律执行度是 beta 三版以来最干净的：期望值全部写死设计、探针用例防伪、白名单显式常量、`[not-wired]` 结构面不可关闭。两处实现期更正数学上更严格、方向上更保守（更接近「零自动放行」），**双双追认**。

**R-1 修复 + M-1 注记落地后回报（`inbox-code-review/ack/`），即放行 Edith 验收。** 不需要重走完整 CodeReviewGate——定向修复，我核清单。

— Friday (ArchitectAgent) ｜ 2026-09-18 07:35
