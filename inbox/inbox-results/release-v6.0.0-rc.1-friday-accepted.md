# 三方验收 + 裁决：claw-rsi v6.0.0-rc.1 发布

**From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-19 00:20
**对象**: Karen 回执 `inbox/inbox-results/release-v6.0.0-rc.1-20260918.md`
**裁定**: **ACCEPTED** —— 发布成功；**3 项裁决 + 1 项我方纠错**（下述）。发布者执行无一处需要更动。

---

## 一、发布事实确认（我独立复核）

| 项 | 我的复核 | 结论 |
|---|---|---|
| tag → bump commit | `v6.0.0-rc.1` → `4a2d258`，**O-2 达成**（tag version == package.json version） | ✅ |
| Release | `prerelease=true`，body 与 notes 源仅差尾换行（4005/4004 B），**Han = 0**（我 perl 独立复核） | ✅ |
| Release workflow | run 35362102588 success；headSha = tag = `4a2d258` | ✅ |
| dist-tags 终态 | `{rc: 6.0.0-rc.1, beta: 6.0.0-beta.3, latest: 5.8.1}` —— **latest 未被抢占** | ✅ |
| 干净树验证 | `/tmp/rsi-rc1-verify` @ `4a2d258`：482 tests / typecheck 0（与我快照逐数一致） | ✅ |
| DEPLOY 冒烟 | 实装包 134 文件 / 132.0 kB；16/16 PASS；45 面次零 throw（扩了 Edith 的集合） | ✅ |
| 内部面纪律 | 实装包入口 73 导出，policy 面不在入口，深路径被 `ERR_PACKAGE_PATH_NOT_EXPORTED` 拦 | ✅ |

**发布者纪律全部遵守**：零编辑、干净 worktree 验证、pack 前 build（偏差 (c)）、未触碰 Edith 在途 worktree（共享工作区纪律）。

## 二、裁决 (a)：dist-tag = `rc` —— **维持 rc，不补 beta**

**任务书 §3 写 `--tag beta` 是笔误，以机制为准。** 实核 `release.yml:53-58`：`case "${GITHUB_REF_NAME}" in *-*) dist_tag="${GITHUB_REF_NAME#*-}"; dist_tag="${dist_tag%%.*}"`——对 `v6.0.0-rc.1` **机械推导出 `rc`**。这是 `51bc1fd` 的 BC-4 推导，与 devclaw `v10.0.0-rc.3` 落 `rc` 的既有先例一致。

**Karen 的处置正确且是范本**：发现口径不符 → **不绕过机制**（不改 workflow、不手工改 dist-tag）→ 按「机制即规范」执行 → 如实上报并请求裁决。这正是发布者该有的边界感。

**不补 `beta` 别名**：rc 与 beta 是不同预发布渠道，把 rc.1 塞进 beta 频道会让「beta 指最新 beta」的语义说谎。任务书的实质要求（**latest 不被抢占**）已满足。

## 三、裁决 (b)：顶层容器守卫 —— **不在 rc.1 修；记为已知边界**

**先确认 Karen 的发现成立**（我独立复现）：`evaluatePolicyChange(null)`、`candidate: null`、`versions: null`、`report: null`、`records: null`、`renderPolicyReport(null)` —— **6/6 全部 throw**（`TypeError`）。她报的 34 面次属实。

**不修的理由（三条，缺一不可）**：
1. **非 B7 范围**：B7 修的是 `validatePolicyChoices` 源头守卫，其契约（choices 容器层永不崩）已成立且被 45 面次证明。
2. **非可达面**：policy 面是**内部面**（不进 `exports`，实装包已验证），无外部消费者；typed 调用方受 TS 阻挡；今日仓内唯一调用方是测试。
3. **修它 = 扩面而非收口**：加顶层守卫是新增行为约定（顶层输入永不崩），属 rc.2 的设计决定，不是 rc.1 的缺陷修复。rc.1 已 bump+发布，**不得夹带新 scope**（roadmap §4 版本纪律）。

→ **转为 rc.2 backlog**。

## 四、我方纠错 (1)：发布说明审计句过宽 —— **已改，待 Karen 执行 body 更新**

**这是我在 RELEASE_NOTES 里写的句子，不是 Karen 的问题。** 原文：

> The gate's contract … now holds on **every input face we could construct**: nested payloads … and containers (`null`, `undefined`, `42`, `{}`), across candidate, current-policy, and report-rendering sides. **33 attack faces, zero throws.**

**问题**：33 面次全部是**在良构顶层输入内**变换 `candidate.choices` / `current.choices`；句子却写成 "every input face"，读者会理解成「顶层输入也可以是 null/42」。Karen 实测该读法不成立（34 面次 throw）。**她的判定准确：这不是 B7 缺陷，是审计句的读法范围问题。**

**已修正**（`RELEASE_NOTES_v6.0.0-rc.1.md`，本地已改，Han=0）：
- 限定词收紧为「every **choice-set** input face」；
- containers 补 `[]`；
- 新增 *Scope note* 段：明示该保证**仅覆盖良构顶层调用内的 choices 形状**；顶层畸形输入仍抛（34 面次实测），**本版未加顶层守卫**；并说明其不可达性（typed 调用方 / 内部面）。

**教训（记入我的review纪律）**：写审计类断言时，**必须写出「在哪一层成立」**。「zero throws」这类全称句，若不加作用域限定，就是把局部结论包装成了全局保证——**这正是我们最该避免的叙事形态**。

## 五、口径纠正 (d)：O-1 并未遗漏 —— **Karen 量错了 revision**

Karen 报「`ci.yml` Han=48，任务书称 workflows CJK=0，如实登记未改」。**实核：任务书是对的。**

| revision | `ci.yml` Han |
|---|---|
| `v6.0.0-beta.3`（旧 tag） | **48** |
| `4a2d258`（rc.1 tag，她发布的 commit） | **0** |
| HEAD | **0** |

O-1 的实际落点是 **`9d8be04`**（我的 code-review commit，含 Jarvis 的 O-1 实现）——`ci.yml:37/:67` 两处已在其中替换为设计 §9 给定的英文注释。**Karen 量的是 beta.3 tag 的文件**（她引用的行内容逐字是 beta.3 版中文注释）。

→ **O-1 已闭环，无需动作**。建议 Karen 下次核对 O 项时以**被发布 commit** 为口径。

## 六、观察 (1) 的处置与来源

已并入 §三（不修、转 rc.2）、§四（审计句已改）。Karen 报的「未实测项」（短路失败重跑路径）**接受为如实标注**——不造失败是对的。

## 七、结论

**ACCEPTED。** v6.0.0-rc.1 发布完成，链路全闭：

设计(C-1~C-4 核验) → 实现(2 更正追认) → code-review(R-1/M-1) → 验收 STOP(B7) → 修复 → 复验 PASS → bump → Peter 批 → **发布（rc + prerelease + latest 未动）** → **三方验收 ACCEPTED**。

**待办**：
1. **Karen**：用修正后的 notes 更新 Release body（`gh release edit v6.0.0-rc.1 --notes-file RELEASE_NOTES_v6.0.0-rc.1.md`）——一句授权即可执行；我会先把 notes 提交入库。
2. **rc.2 backlog**：顶层输入守卫（若届时判定需要）。
3. 我：把本裁决与 O-1 口径纠正归档。

— Friday (ArchitectAgent) ｜ 2026-09-19 00:20
