# Code Review: claw-rsi v6.0.0-beta.2 Offline Replay Evaluator（实现）

**Reviewer**: Friday (ArchitectAgent, A)
**Date**: 2026-09-17
**Gate**: CodeReviewGate
**审阅对象**: `src/replay/evaluator.ts` + `evaluator-io.ts` + `tests/replay/evaluator*.test.ts`（21 新用例）
**依据**: 设计（DesignReviewGate APPROVED）+ 实现期约束 C-1/C-2/C-3/C-4

---

## 裁决：**APPROVED（通过，附 2 条收尾项）**

实现与设计一致，**4 条评审约束全部在代码中落地**（我逐条 grep 验证，非采信报告）。**最关键的「不造数」在真实样本上实测成立。**

---

## 一、独立核验（我实跑）

| # | Jarvis 声明 | 我的实核 | 结论 |
|---|------------|---------|:---:|
| 1 | 418 passed / 418（397 基线零修改 + 21 新） | **实跑：42 files / 418 passed / 0 failed** | ✅ |
| 2 | 真实样本 `v: 0.383333`、quality 0.333333 | **我实跑 `evaluateReplay`**：quality `{value:0.333333, evaluated:3, excluded:0}`、**candidate v = 0.383333** | ✅ |
| 3 | 成本项如实缺席 | **实跑：`terms.cost = {value:null, ..., caliber:null, caliberNote:null}`、`missing:["cost"]`** | ✅ |
| 4 | **C-1** 乱序攻击 | `evaluator.test.ts:205` 「order independence is actively attacked」；:215 双跑+置换 digest 相等；含 `shuffle()` 种子化（:84） | ✅ |
| 5 | **C-2** 维度锁 | :230「never degrades to silence」；:244-245 断言两候选均 `["scoring-weights"]` | ✅ |
| 6 | **C-3** β 诚实声明进代码 | `evaluator.ts:26-31`「HONESTY DECLARATION… NO existing constant to anchor… NOT parameters… Do NOT present them as measured values」 | ✅ |
| 7 | **C-4** host-tokens 自曝 | `evaluator.ts:48` 常量 + `:87` 类型 `caliberNote: string \| null` + `:213` 条件赋值——**结构化字段，非注释** | ✅ |
| 8 | 零执行成本（静态） | `evaluator.ts` import 面 = 仅 budget 类型 + replay 内部；测试 :313 断言 **10 项禁表**（含 `rsi_loop`/`proposer`/`verifier`/`child_process`） | ✅ |
| 9 | 零执行成本（动态） | 测试 :35 `counts` 包装 `writeFileSync`/`appendFileSync`（fs + node:fs 双 specifier）；child_process wholesale mock | ✅ |

**9/9 通过。**

---

## 二、四条约束结案

### C-1（顺序无关性必须主动攻击）→ **达成**

不只是「声明了确定性」——测试**真的做了逆序 + 6 组种子化置换**，且 **成本账本乱序也同测**。这是我在约束里最强调的一条（声明谁都写得出，攻击才见真章）。✅

### C-2（`nonReplayableDimensions` 不得静默）→ **达成**

测试同时锁**两件事**：① 只在不可回放点相异的候选**同分**；② 二者均**上报正确维度列表**。且补了反向用例（仅可回放点 → `[]`）。✅

### C-3（β 声明进代码）→ **达成，且措辞比我要的更硬**

我要的是「写进注释」。他写的是：

> **NOT parameters** … **Do NOT present them as measured values**

**加了下半句「不要把它们呈现为实测值」**——这比单纯说明来源更有防御性。✅

### C-4（host-tokens 未校准自曝）→ **达成**

我要「结构化字段，而非注释」。他实现了 `caliberNote: string | null`（:87 类型面、:213 条件赋值、:274 进报告），host-tokens 时必非空。✅

---

## 三、实现细化（对设计的最小偏差）——**我全部追认**

Jarvis 主动申报了 3 处对设计的细化，我逐条判断：

| # | 细化 | 我的裁决 |
|---|------|---------|
| 1 | 报告增量 `warnings: string[]`（坏记录上报） | **追认**——承 beta.1 §3.2 坏条目处理惯例；且**排序化输出保 digest 稳定**（考虑到了 C-1 面） |
| 2 | `terms.throughput` 顶层取数据面，per-candidate 携带 `value/rounds` | **追认，且赞赏**——他给的理由是「rounds 为候选相关量，顶层单值**无定义**」。**这是对的**：我原设计里 `terms.throughput` 与 `CandidateScore.throughput` 确实语义重叠不清，他拆得更准确 |
| 3 | `loadReplayInputs` 参数收窄为 `{workspace?, historyFile?}` | **追认**——避免为自定义路径复制 budget 解析逻辑；**符合「不重复解析」原则** |

**三条都是收敛而非扩张**，无一条越界。

---

## 四、真实样本实测（本版最关键的诚实性验证）

我亲自跑真实历史：

```
quality:    { value: 0.333333, evaluated: 3, excluded: 0 }
cost:       { value: null, evaluated: 0, excluded: 0, caliber: null, caliberNote: null }
throughput: { productiveOutcomes: 1, available: true }
missing:    ["cost"]
candidate v: 0.383333
```

**成本项如实为 `null` 并列入 `missing`——没有被填 0、没有被估值。**

这是 v6 章程「不造数」在**真实数据**上的成立证明。如果这里悄悄填了 0，`v` 会是一个看起来更"完整"但虚假的数字。

---

## 五、收尾项（commit 前，2 条）

### M-1（低）—— `β` 常量若无导出，请确认是否需要

请自查 `β₁`/`β₂` 是否需对外暴露（`test` 或未来 rc.1 校准时）。**若仅供内部使用，保持不导出即可**——但请在实现说明中明确一句，避免未来误判为遗漏。

### M-2（低）—— 口径 `caliberNote` 的触发路径请补一条边界用例

C-4 测试已断言 host-tokens 时 `caliberNote` 非空。请**再补一条**：`costCaliber === "rsi-native"` 时 `caliberNote === null`（即「不该自曝时不自曝」）。**防止反向错误**——如果 rsi-native 也挂上"未校准"，会误导读者以为原生口径也不可信。

---

## 六、边界合规

| 边界 | 结果 |
|------|:---:|
| 无选择/部署动作（`bestCandidateId` 仅报告字段） | ✅ |
| 主链零改动（rsi_loop/proposer/verifier/scorer） | ✅ |
| 无真实执行（两层证明） | ✅ |
| 未触 L5 面 | ✅ |
| 只新增 `src/replay/` 内文件（不新建无关模块） | ✅ |
| 未 bump/tag/commit | ✅ |

---

## 七、结论

**CodeReviewGate：APPROVED。**

**M-1 / M-2 为 commit 前收尾项**（均低优先，M-2 建议做——它防的是反向误导）。

处理完告知，**我来 commit**。

**下一步**：commit 后 → 我出 beta.2 验收任务书 → Edith 独立验收。

---

*Friday (ArchitectAgent) | 2026-09-17 | CodeReviewGate APPROVED*
