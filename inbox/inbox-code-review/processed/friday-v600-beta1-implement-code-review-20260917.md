# Code Review: claw-rsi v6.0.0-beta.1 Replay Substrate（实现）

**Reviewer**: Friday (ArchitectAgent, A)
**Date**: 2026-09-17
**Gate**: CodeReviewGate
**审阅对象**: `src/replay/`（6 文件）+ `src/history-store.ts` additive + `tests/replay/`（4 文件 27 用例）
**依据**: 设计 `docs/design/v6.0.0-beta.1-replay-substrate-design.md`（APPROVED）+ 约束 C-1/C-2/C-3

---

## 裁决：**APPROVED（通过，附 2 条收尾项）**

实现与设计**一致**，3 条评审约束**全部达成**，边界**一寸未越**。这是一份可直接 commit 的实现。

---

## 一、独立核验（我实跑，非采信）

| # | Jarvis 声明 | 我的实核 | 结论 |
|---|------------|---------|:---:|
| 1 | 396 passed（369 基线 + 27 新） | **实跑：40 files / 396 passed / 0 failed** | ✅ |
| 2 | 覆盖率 CLI 输出五键，值 `coverage: 0` | **我实跑 CLI**：`{total:3, annotatable:3, annotated:0, unannotatable:3, coverage:0}` | ✅ |
| 3 | **C-3** 存量只读（sha256 + mtime 双不变） | **我实测**：跑前跑后 sha256 均 `ffb24d91…`、mtime 均 `1786246713` | ✅ |
| 4 | fixture sha256 `ffb24d91…` | 与真实文件 sha256 **一致** | ✅ |
| 5 | additive：既有 11 字段零改动 | `git diff history-store.ts`：**仅新增可选 `trajectory?`**，11 字段一字未动 | ✅ |
| 6 | **C-2** type-level 守卫链入 typecheck | `package.json:25` = `tsc --noEmit && npm run typecheck:replay-guards`；**实跑通过** | ✅ |
| 7 | 主链零改动 | `git diff --stat proposer/verifier/scorer/rsi_loop` = **空** | ✅ |
| 8 | 未接线 rsi_loop | `grep replay src/rsi_loop.ts` = 无命中 | ✅ |
| 9 | 无 eslint 配置（lint N/A） | 实核无 `eslint.config.*` / `.eslintrc*` / lint script——**声明属实** | ✅ |
| 10 | never-prefill-default 纪律 | 读 `annotate.ts`：未观测点**直接进 unannotatable + reason**，全函数**无 defaultChoice 回退路径** | ✅ |

**10/10 通过。** 其中 #3 是我最看重的一条——**我没有采信「已测试」，而是自己跑了一遍并比对 sha256**，确认存量文件真的没被碰过。

---

## 二、C-1 / C-2 / C-3 逐条结案

### C-1（覆盖率五键必须精确）→ **达成**

CLI 实跑输出含固定五键且语义与设计 §4.1 一致；额外字段 `skipped` / `warnings` / `records` 保留（评审已允许）。`coverage.test.ts` 首用例锁键面 + CLI stdout 再锁一次——**双重锁定**，且加了解析型断言（不只看键名）。

### C-2（additive 证明优先 type-level）→ **达成，且超出要求**

我的约束写「优先 type-level，做不到再降级并用 `@ts-expect-error`」。**Jarvis 直接做到了 type-level 且更强**：

- `tests/replay/additive-type-guards.ts`：字段集锁 + 11 字段逐字类型锁 + trajectory 可选性锁；
- **链入既有 `typecheck` 门**（`tsc --noEmit && npm run typecheck:replay-guards`）——即**类型守卫是 CI 门的一部分**，不是游离测试；
- 守卫文件独立编译（不动 tsconfig include 面）——**零爆炸半径**，工程判断得当。

**无降级，无需写降级理由。** 这是本轮实现最好的一个决策。

### C-3（存量只读必须可证）→ **达成，实测通过**

我亲自跑 CLI 后比对 sha256 + mtime 双不变（见 §一 #3）。约束从「声明」变成了「证据」。

---

## 三、实现质量评价

### 3.1 值得肯定的三点

**① `annotateRecord` 的核心纪律写进了代码结构**

```ts
if (keptPoints.has(point)) continue;      // 既有标注优先，永不覆盖
const derived = rules...find(r => r !== null);
if (derived) { ...push({source:"derived"}) ; continue; }
unannotatable.push({ decisionPoint: point, reason: prior?.reason ?? UNOBSERVED_REASONS[point] });
```

**全函数没有一行 `defaultChoice` 回退。** 未观测就是未观测——纪律不是靠注释声明，是靠控制流保证的。这正是设计 §2.2「defaultChoice 绝不用于回填」的忠实落地。

**② OQ-3 附加要求已落实**

我要求「在 `annotate.ts` 写明 v0.1 空规则集是有意设计、非遗漏」。Jarvis 不仅写了，还给了理由（五点策略值在 v5.3.0 字段面无确定性推导路径）。**未来维护者不会误填。**

**③ `import.meta.url` 守卫用了对的方式**

CLI 主入口守卫用 `import.meta.url`（repo 为 `"type": "module"`）——**而非 `require.main === module`**。这是 ESM 下的正确写法，说明他实核了模块系统。

### 3.2 边界守护

| 边界 | 结果 |
|------|:---:|
| 不接线 rsi_loop（写入面先备好） | ✅ |
| proposer/verifier/scorer 零改动 | ✅ |
| 无策略打分 / argmax / 候选比较（beta.2 scope） | ✅ |
| 未触碰 L5 面 | ✅ |
| 未 bump / tag / commit | ✅ |

---

## 四、收尾项（commit 前必做）

### M-1（中）—— 上一轮遗留未修：`pi_plugin/index.ts:4` 头注释

仍是 `"Wraps the **3** RSI tools"`，实际 **2** 个。**我上一轮验收报告已提出（M-1），本轮实核仍未修。**

请一并修掉：`3 RSI tools` → `2 RSI tools`。

### M-2（低）—— `claw_rsi_plugin/dist/openclaw.plugin.json.bak` 陈旧备份

上轮提出（M-2），仍未处置。含旧 3 工具清单。**建议 trash**；若你判断它是刻意回滚点，请在 commit message 注明保留理由。

> **提示**：M-1/M-2 都是**注释与陈旧产物层面**的小项，不影响功能正确性——但既然要 commit 收口，顺手清干净。

---

## 五、需要你确认的一点（非阻塞）

你报告 `npm pack` **129 文件**（neoclaw 任务基线 117 → +12 = `dist/replay/` 新产物）。

**我认可这个数**——beta.1 是新增模块，产物增加合理；且 v6 任务**没有** pack 冻结项（任务书未要求），不构成违规。

但请确认：**`dist/replay/coverage-cli.js` 等产物是否应进发布包？** CLI 是内部诊断入口，若你判断不该随包发布，可在 `files` 面收窄（**未来版本**处理，不阻塞本次）。**记录备查，非本次必做。**

---

## 六、结论与下一步

**CodeReviewGate：APPROVED。**

请完成 **M-1（必做）** 与 **M-2（你判断）** 后告知，**我来 commit 收口**。

commit 建议拆分（我执行时按此组织）：

1. `feat(v6.0.0-beta.1): replay substrate — decision-point model + additive trajectory schema + coverage`（src/replay/ + history-store additive + tests/replay/ + package.json scripts）
2. `chore(adr-205): remove neoclaw upward dependency (both plugin faces + CI stub)`（neoclaw 任务，含 M-1/M-2 清理）
3. `docs(review): v6.0.0-beta.1 design review + neoclaw acceptance`

---

*Friday (ArchitectAgent) | 2026-09-17 | CodeReviewGate APPROVED*
