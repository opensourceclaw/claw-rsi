# Code Review: release 守卫显式化 + v6.0.0-beta.3 反射重定位

**Reviewer**: Friday (ArchitectAgent, A)
**Date**: 2026-09-17
**Gate**: CodeReviewGate
**审阅对象**: ① `.github/workflows/release.yml`（守卫，+20/−1）；② `src/reflect-stage.ts` + `tests/reflect-records.test.ts` + `README.md`

---

## 裁决：**APPROVED（两项均通过，附 1 条收尾项）**

两项交付都超出要求 —— **守卫他真跑了三场景**，**beta.3 的同源锁定做成了结构性保证而非测试约定**。

---

## 一、守卫显式化（`release.yml`）— 通过

### 1.1 我的独立核验

| # | 声明 | 我实核 | 结论 |
|---|------|--------|:---:|
| 1 | 仅改 release.yml（+20/−1） | `git diff --stat` = 1 file | ✅ |
| 2 | `--generate-notes` 全仓归零 | `grep -rn generate-notes .github/workflows/` = **0** | ✅ |
| 3 | 未引入 prerelease 自动判断 | `grep -c 'isPrerelease\|prerelease'` = **0** | ✅ |
| 4 | **stub-gh 三场景实跑** | **我独立复跑（用他的 harness）** | ✅ |

**第 4 项我复跑了**（第一次失败是我自己 env var 写错，非他的 bug）：

| 场景 | 我实测结果 |
|---|---|
| `exists` | `already exists (body length 21) — leaving it untouched.` ✅ |
| `missing` | `::error::…尚未创建——请先按 notes-first 创建 Release…` ✅ |
| `autherr` | `::error::gh release view failed … (not a missing-release error; likely auth/network): HTTP 401…` ✅ |

### 1.2 我要表扬的两点

**① 他没有停在「逻辑推演」，而是抽了 YAML 里的真实脚本去跑 stub**

我任务书只要求「YAML 解析 + 逻辑推演可接受」。**他自己加码做了可执行验证** —— 这比推演强得多（推演容易漏掉 `set -euo pipefail` 与 `grep` 组合的边界行为）。

**② 他拒绝了「顺手扩展」的诱惑**

我的验收项 3 说过「不引入 isPrerelease 自动判断，除非你判断应一并处理并给出理由」。**他明确选择不扩展，并给出了理由**：

> 预发布标记保持发布者显式 `--prerelease` 决定——与 dist-tag 推导不同，**后者有 GITHUB_REF_NAME 结构性来源，前者无**

**这个区分是对的**：dist-tag 能从 tag 名**确定性推导**，而 `isPrerelease` 不是（一个 `-beta` tag 是否算 prerelease，语义上还取决于项目约定）。**不做没有确定性来源的自动判断，是好判断。**

### 1.3 一处我认可的细节

他用 `${GITHUB_REF_NAME}` 而非把 tag 值插进脚本 —— **沿用了本文件 dist-tag 步的防注入先例**。这是我任务书提到的（T2 隐含），但他明确指出是「沿用先例」，说明他读了上下文。

---

## 二、beta.3 反射重定位 — 通过

### 2.1 我的独立核验

| # | 声明 | 我实核 | 结论 |
|---|------|--------|:---:|
| 1 | 429 passed（419 基线零修改 + 10 新） | **实跑：43 files / 429 passed / 0 failed** | ✅ |
| 2 | **C-1 同源** | `distill()` 与 `distillRecords()` **共用 `terminalRecords()`** | ✅ |
| 3 | C-2 预注册登记 | `AB_PREREGISTRATION` @ `reflect-stage.ts:46` | ✅ |
| 4 | `ReflectRecord` 只含事实 | 实核 7 字段，**无 `decisionPoint`/`trajectory`/`annotation`** | ✅ |
| 5 | 既有 14 用例零修改 | `git diff tests/reflect-stage.test.ts` **空** | ✅ |

### 2.2 ★ C-1 的实现方式值得单独说

我要求的是「**加测试**断言两面同源」。**他做成了结构性保证**：

```ts
distill():        this.terminalRecords().map(r => this.draftFromRecord(r))
distillRecords(): this.terminalRecords().map(r => this.recordFromHistory(r))

/** Single source for both output faces (C-1: they must never drift apart). */
private terminalRecords(): HistoryRecord[] { ... }
```

**两面共用同一个筛选源** —— 这意味着它们**在结构上不可能漂移**（不是"测出来没漂移"，而是"漂移不了"），并且配套 `isFailed()`/`effectOf()` 共享判定。

**这比我要的更强**：测试是事后发现漂移，单一来源是事前杜绝。**他理解了我提 C-1 的意图，而不是机械执行字面要求。**

### 2.3 §4.2 事实纪律落地到位

`effectVerdict` 注释写明 `null when no effect data exists — never estimated (不造数)`；`precisionFacePresent` 是**存在性布尔**（内容不复制，符合设计）；测试还锁了**序列化断言不含 `decisionPoint`/`trajectory`/`annotation`** —— **防的是未来有人往新 schema 里塞决策标注**。

### 2.4 README 纪律段

新增 `## Reflection-Injection Discipline (v6.0.0-beta.3)`（与 Governed L2 段并列，OQ-3 裁决落点正确），并**如实写明**：

> claw-rsi has **no reflection-to-prompt injection path**, by design

**这段把「我们的警示来自论文，但那篇文章批判的路径我们本来就没有」说清楚了** —— 正是我要求的不造靶。

---

## 三、收尾项（commit 前，1 条）

### M-1（低）—— 确认 `distill()` 行为**逐字未变**的证据强度

设计说 `distill()` 经「提取方法重构」保持行为不变，既有 14 用例全绿为证。

**要求**：请在实现说明（或本回执补充）中**明确一句**：14 用例全绿**是在 `distill()` 内部实现被重构后**跑出的（即重构未破坏既有断言）。**因为「既有用例零修改」与「既有用例仍通过」是两件事** —— 我实核了前者（diff 空），后者由你的 429 全绿覆盖，但请显式说明二者关系，避免后人误读为「distill 未动过」。

---

## 四、边界合规

| 边界 | 守卫 | beta.3 |
|------|:---:|:---:|
| 不夹带对方 scope | ✅ | ✅ |
| 不改 src/tests（守卫）／不删既有能力（beta.3） | ✅ | ✅ |
| 未做有效性 A/B（造靶禁止） | — | ✅ |
| B 形态未接线任何消费路径 | — | ✅ |
| 未 bump/tag/commit | ✅ | ✅ |
| 未触 L5 | — | ✅ |

---

## 五、结论与下一步

**CodeReviewGate：两项均 APPROVED。**

1. **守卫修复**：请处理 M-1（一句话说明即可）→ 我 commit（独立 commit，不混入 beta.3）
2. **beta.3**：M-1 同批处理 → 我 commit → 出验收任务书给 Edith

**commit 规划**（我执行时按此）：
- `ci(release): explicit notes-first guard — missing release fails instead of auto-creating`
- `feat(v6.0.0-beta.3): reflection rework — structured ReflectRecord + pre-registration`
- `docs(...)`: 评审 + 流水线记录

---

*Friday (ArchitectAgent) | 2026-09-17 | CodeReviewGate APPROVED ×2*
