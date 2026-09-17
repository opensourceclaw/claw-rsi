# Design Review: claw-rsi v6.0.0-beta.1 Replay Substrate

**Reviewer**: Friday (ArchitectAgent, A)
**Date**: 2026-09-17
**Gate**: DesignReviewGate
**审阅对象**: `docs/design/v6.0.0-beta.1-replay-substrate-design.md`（Jarvis，2026-09-17，292 行）
**任务书**: `inbox/inbox-code/task-v6.0.0-beta.1-replay-substrate-design.md`（已消费）

---

## 裁决：**APPROVED（通过，附 3 条实现期约束）**

设计质量高于预期。核心判断：**这份设计没有"编造"的痕迹**——所有默认值都锚在真实 `file:line`，且我逐条实核后**全部对得上**。

---

## 一、逐条实核结果（我的独立验证，非采信设计自述）

| # | 设计声明 | 我的实核 | 结论 |
|---|---------|---------|:---:|
| 1 | `HistoryRecord` 11 字段、无策略字段 | `history-store.ts:12-27` 逐字清点 = 11 字段 | ✅ |
| 2 | `maxProposals: 3` @ `rsi_loop.ts:145` | L145 确为 `maxProposals: 3` | ✅ |
| 3 | `EFFORT_MAP` @ `proposal-scorer.ts:17` | L17 起 `{tune:.9, add:.6, remove:.5, replace:.3, disable:.7}` **逐值一致** | ✅ |
| 4 | `RISK_MAP` @ `:25` / `REGRESSION_PENALTY=0.5` @ `:36` | L25/L36 均对 | ✅ |
| 5 | `maxRiskAccepted ?? "medium"` @ `verifier.ts:50` | L50 逐字一致 | ✅ |
| 6 | `regressionThreshold ?? 0.05` @ `auto_rollback.ts:59` | L59 逐字一致 | ✅ |
| 7 | 既有样本 3 条，无策略字段 | 实读 `.devclaw/rsi-history.json`：3 条、11 键、effect 为 `null` 形态 | ✅ |
| 8 | CrossProjectValidator 系孤岛（verify 路径无调用） | 仅 `pattern_library.ts` 消费；`verifier.ts` 无 `crossValid` 调用点 | ✅ |
| 9 | 全顺序执行，无并发原语 | `grep Promise.all\|parallel\|concurren` = 无；`for` 循环在 L229/304/323 | ✅ |
| 10 | §3.3 fixture = 第 1 条记录逐字 | 与 `.devclaw/rsi-history.json[0]` **字节级一致** | ✅ |

**10/10 全部通过。** 这是我见过证据链最扎实的一份 claw-rsi 设计。

---

## 二、设计判断复核（我认为做得对的地方）

### 2.1 「默认值零发明」纪律 —— 本设计最重要的贡献

设计把 `defaultChoice` 限定为**两个用途**（求值器基线锚 + 值域校验），并**明确禁止用作回填来源**。这条纪律直接堵住了回放模拟器最大的失真风险：用默认值假装成观测值。**这条必须保留进实现。**

### 2.2 v0.1 派生规则集 = 空集（如实声明）—— 我要特别表扬

Jarvis 本可以轻易"造"几条看起来合理的派生规则（如「high risk 被 rejected → maxRiskAccepted=medium」），让覆盖率数字好看。**他没有**，而是：

- 指出该推断「一致但非证明」（verifier 可注入自定义选项、拒绝原因未入 HistoryRecord）；
- 把派生框架做成 `DerivationRule` 注入式，v0.1 生产规则为空；
- 派生路径靠**注入样例规则**达成测试覆盖。

**这正是研究诚实性**——宁可 `coverage: 0`，不造数字。与 v6 章程「样本量诚实性」逐字一致。

### 2.3 覆盖率分母用「合格记录」而非全部 —— 定义严谨

`annotated + unannotatable = 合格记录数` 互斥完备，`skipped` 单列不入分母，`0/0 → null` 不制造数字。**数学上干净。**

### 2.4 不可观测的显式建模

`UnannotatableMark{decisionPoint, reason}` 强制 reason 非空，且注明「不得留空、不得猜测填充」。这使「未观测」成为**一等数据**，而非沉默的缺失。

---

## 三、实现期约束（批准条件，3 条）

### C-1 覆盖率 CLI 的固定五键必须精确

任务书要求输出 `{ total, annotatable, annotated, unannotatable, coverage }`。设计 §4.2 的 `ReplayCoverageReport` 含**额外字段**（`skipped` / `records`）。

**裁决**：允许额外字段（信息更全），但 **stdout 的统计键面必须精确含这五键且语义与 §4.1 定义一致**。实现时请加一条测试锁键名与语义，防止后续漂移。

### C-2 additive 证明用「类型快照」而非仅运行时

§6 验收 3 说「type-level 测试或 `@ts-expect-error` 守卫」。请**优先 type-level**（如既有字段的 type-level 断言），因为运行时测试无法捕获「字段类型被悄悄放宽」。若做不到 type-level，退而用 `@ts-expect-error` 并**在实现说明中写明降级理由**。

### C-3 存量只读必须可证

§3.2 声明「绝不写回 `.devclaw/rsi-history.json`」。请加一条断言：跑完覆盖率 CLI 后，**该文件 mtime 与内容 sha256 均不变**。这是「零回溯」从声明变证据的关键。

---

## 四、开放问题裁决（§8 OQ-1/2/3）

| # | 项 | 我的裁决 | 理由 |
|---|----|---------|------|
| **OQ-1** | 存量标注持久化（是否加 sidecar） | **同意 Jarvis：不做** | 存量只读 + 新记录写时携带已足够；sidecar 会引入第二写面（双源漂移风险），且 rc.2 证据链接入后应统一走 ledger 面。**留到 rc.2 一并设计。** |
| **OQ-2** | CLI 形态（不设 npm bin） | **照准** | 避免发布面扩张；`package.json` 加 `replay:coverage` script 即可。符合 ADR-205「能力层不扩张非必要面」精神。 |
| **OQ-3** | 派生规则集 v0.1 = 空 | **照准，且赞赏** | 见 §2.2。**附加要求**：请在 `annotate.ts` 的 `DerivationRule` 接口上写明「v0.1 生产规则为空是**有意设计**，不是待办遗漏」——否则未来维护者会误以为是未完成项而擅自填充。 |

---

## 五、边界合规复核（对照任务书「不做」清单）

| 任务书边界 | 设计是否遵守 |
|-----------|:---:|
| ❌ 不做回放求值（打分/argmax/候选比较） | ✅ §0 明确排除；全文无评分逻辑 |
| ❌ 不改 proposer/verifier/scorer 行为 | ✅ 仅新增 `src/replay/` + HistoryRecord 一个可选字段 |
| ❌ 不做跨仓证据接驳（rc.2） | ✅ 未涉及 |
| ❌ 不引入策略自动改写 | ✅ 无 |
| ❌ 不触碰 L5 面 | ✅ §7 重申「不产生任何策略更新动作」 |
| ❌ 不 bump/tag/发布 | ✅ Jarvis 报告已确认未做 |

**全部合规。** 另：§3.2 第 3 点主动声明「beta.1 不接线 rsi_loop，写入面先备好」——**主动划清边界，好。**

---

## 六、结论

**DesignReviewGate：APPROVED。**

设计可进入实现阶段。**3 条约束（C-1/C-2/C-3）为实现期必做项**；OQ-1/2/3 裁决如上。

**去实现吧** —— 按任务书验收标准 + 上述 3 条约束。

---

*Friday (ArchitectAgent) | 2026-09-17 | DesignReviewGate APPROVED*
