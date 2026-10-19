# 完成回执：claw-rsi v6.0.0-rc.1 发布（Governed Meta-Policy Lifecycle）+ DEPLOY + OPERATE

**Status**: complete（发布成功；交付物复验 16/16 PASS，其中 B7 类 **45 面次零 throw**）｜**1 项口径不符需你裁决**（dist-tag，见偏差 (a)）｜**1 项新发现**（发布说明审计句的范围，见观察 (1)，非阻断）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-18 ｜ **Stage**: RELEASE → DEPLOY → OPERATE
**Task**: `inbox/inbox-release/task-release-v6.0.0-rc.1.md`（+ `…-approved.md`；Peter APPROVED 2026-09-18 23:18）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键结论前置）

**v6.0.0-rc.1 已发布**，tag 打在 **bump commit `4a2d258`**（**O-2 新纪律达成**：tag version `v6.0.0-rc.1` == `package.json` version `6.0.0-rc.1`；`RELEASE_CHECKLIST.md:15` 已含该检查项）。Release `prerelease=true`、body 与 notes 源仅差尾换行；tarball **134 文件 / 132.0 kB**。

**G-1 短路首次真实闭环**：本次是**未发布的新版本**，日志证明短路**未误伤**——`npm notice 📦 @opensourceclaw/claw-rsi@6.0.0-rc.1`、`total files: 134`、**`Publishing to https://npm.pkg.github.com with tag rc and restricted access`**。这把我上一轮 G-1/G-2 回执中标注为「**未实测**」的那一项（新版本不被短路）**补成了真实面证据**。

**⚠️ 一处口径不符（须你裁决）**：任务书 §3 写 **`npm publish --tag beta`**，但 workflow 的 **BC-4 推导**（`51bc1fd`）对 `v6.0.0-rc.1` 推导出 **`--tag rc`**，实发即 **`rc`**。我**没有绕过机制**（改 workflow 或在发布后手工改 dist-tag 均属越权），按"机制即规范"执行并如实上报。**终态**：`{rc: 6.0.0-rc.1, beta: 6.0.0-beta.3, latest: 5.8.1}` —— **`latest` 未被抢占**（任务书括号里的实质要求已满足）；devclaw `v10.0.0-rc.3` 也是落 `rc` 并已获追认，故我判断这是口径笔误而非策略变更。**若你要的是 `beta` 也指向 rc.1，一条命令即可**（`npm dist-tag add @opensourceclaw/claw-rsi@6.0.0-rc.1 beta`）——**待你一句话授权，我不自行执行**。

## RELEASE

| 步骤 | 结果 |
|------|------|
| 发前同步 | ✅ `3c966e9..00c2328 main`：一并推送本地 ahead 的 **8 个 commit**（设计/评审/实现/B7 修复 `0abfe20`/bump `4a2d258`/验收/任务书，全属 rc.1 链） |
| 干净树验证 | ✅ `git worktree add --detach 4a2d258`（`/tmp/rsi-rc1-verify`）+ 相对 `node_modules` 链接 → **48 files / 482 tests passed**、`npm run typecheck`（含 replay-guards）**exit 0**，与你快照**逐数一致** |
| tarball（构建后测） | ✅ 干净检出 `npm run build` 后 `npm pack --dry-run` = **134 files / 132.0 kB**（unpacked 444.7 kB、shasum `23621ecd…`）——**偏差 (c) 纪律已遵守**（未构建时不报数） |
| tag | ✅ **附注 tag** `v6.0.0-rc.1` → **`4a2d258`**（tag object `8c68c2d658b381ab9eb71e9b3c03dc9cac548fec`）＝ bump commit |
| Release（先建） | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-rc.1 ：`isPrerelease=**true**`／`isDraft=false`／`targetCommitish=main`／title `claw-rsi v6.0.0-rc.1` |
| release workflow | ✅ run **35362102588** **success**（release job **1m35s**），headSha = tag = `4a2d258` |
| 短路实证（G-1 新版本路径） | ✅ 探测未命中 → 走到 `npm publish`：`npm notice 📦 @opensourceclaw/claw-rsi@6.0.0-rc.1`／`total files: **134**`（与本地干净 pack 一致）／**`with tag rc`**；CI 内测试 `48 files / 482 passed` |
| 守卫步实证 | ✅ `Release v6.0.0-rc.1 already exists (body length 3962) — leaving it untouched.` —— 未创建、未覆写 ✓ |
| body 复核 | ✅ 逐字节 diff 与 notes 源**仅差 1 行**（尾换行）：**body 4005 B / notes 源 4004 B**；**Han = 0**（我用 `\p{Han}` 独立复核） |
| CI on main | ✅ run **35362097847** success（`00c2328`） |
| 终态 registry | ✅ packument 实拉：**`{rc: '6.0.0-rc.1', beta: '6.0.0-beta.3', latest: '5.8.1'}`** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-rc.1
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/35362102588
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-beta.3...v6.0.0-rc.1

## DEPLOY（交付物冒烟：实装包内 16/16 PASS）

干净目录 `/tmp/rsi-rc1` 实装 `npm i @opensourceclaw/claw-rsi@6.0.0-rc.1`（0 vulnerabilities）→ 包内 **134 文件**、`exports` 仍 `{".":…,"./pi":…}`、包入口 **73 导出**（policy 面**不在**入口，深路径被 `ERR_PACKAGE_PATH_NOT_EXPORTED` 拦——G-3 内部面纪律在实装包内成立）。

| 检查（对应 notes 边界） | 结果 |
|---|---|
| **Boundary 3／B7 类零 throw** | ✅ **45 面次**（15 类畸形 × 3 面：`gate:candidate.choices` / `gate:current.choices` / `report:render`）**零 throw**，产出决策仅 `rejected` / `requires-human-review`——**独立复跑 Edith 的集合**且扩了 4 类（字符串 `"abc"`、NaN 嵌套、`Infinity`、未知 decisionPoint、重复/缺失点、额外键） |
| **B7 定点复现** | ✅ `candidate.choices = 42` → **rejected + `#1 lineage: invalid choice set: choice set is not an array`**；源头守卫 `validatePolicyChoices(42/undefined).ok === false` ✓ |
| **Boundary 1 零自动准入** | ✅ well-formed 变更（Δπ 在可回放点上、证据可复算、lineage/rollback 均 ok）→ **`requires-human-review`**，唯一诚实行 `#7 sample: adequacy thresholds uncalibrated`；**45+ 面次中无一面达到 `admissible`** |
| **证据面（hash 白名单）** | ✅ `reportHashOf` 对 `warnings` / `bestCandidateId` 变化**不变**、对 `deltaVsCurrent` 变化**变**；**可复算 ≠ 与提交报告一致**：篡改提交报告 → `recomputable=true` 但 `evidence.ok=false` → **rejected + `#2 … does not match the stated evidence hash`**（两件事分开判定，符合设计） |
| **π⁰ 锚定** | ✅ `initialPolicy(now).id = π:44368618a040a092` = `policyIdOf(choices)`，且 canonical 串与 `getDecisionPoint(p).defaultChoice()` × 5 **逐字节相同** |
| **Boundary 2 `[not-wired]`** | ✅ adopted 版本 → `markers.notWired ≥ 1` 且文本含 `[not-wired]`；注入 `wired:true` / `notWired:0` / `disableNotWired:true` **输出不变**（结构上不可关） |
| 内部面不可达 | ✅ 入口不导出 `evaluatePolicyChange`/`initialPolicy`/`renderPolicyReport`/`POLICY_STORE_RELPATH`；深路径导入被 exports 拦 |

## OPERATE

- dist-tags：`{rc: 6.0.0-rc.1, beta: 6.0.0-beta.3, latest: 5.8.1}` —— **`latest` 未被预发布抢占**；`beta` 仍指 beta.3（未被顺手改写）
- 清理：`/tmp/rsi-rc1-verify` worktree 已 `remove --force` + `prune`（主仓 `node_modules` 252 项完整）；**Edith 的 worktree `/tmp/edith-rsi64-wt` 我未触碰**（共享工作区纪律：发布者零清理他人在途工作）
- 我**未修改任何仓库文件**（notes/checklist/bump 全由你方就位）；回执外零新增

## 观察（1 项新发现，需你裁决；非阻断）

**(1) 发布说明「For auditors」审计句的可读范围 > 已实测范围（LOW–MED）**
- **句子**：`…now holds on every input face we could construct: nested payloads (…) and containers (null, undefined, 42, {}, []), across candidate, current-policy, and report-rendering sides. 33 attack faces, zero throws.`
- **实测**：Edith 的 33 面次我复跑**全过**（其范围 = **choices 容器** × 3 面，与她报告 §1 表格一致）。但我另构造 **41 面次「顶层容器/必填字段被置为容器」**（`evaluatePolicyChange(null)`、`candidate=null`、`versions=null/42/{}`、`report=null/42`、`records=null`、`candidates={}`、`renderPolicyReport(null/{...})`）→ **34 面次 throw**（`Cannot read properties of null (reading 'choices'/'versions')` 类）。
- **判定**：这**不是** B7 修复的缺陷（修复范围 = `validatePolicyChoices` 源头守卫，其契约成立），也**不是** typed 调用面的问题（这些输入违反 TS 类型、且 policy 面是**内部面**、无外部消费者）。风险是**审计句的读法**：读者可能把 "containers (null, undefined, 42, {})" 理解为"**顶层输入**也可以是 null/42"，而实测只在 **choices 容器**层成立。
- **建议**（不自行裁决）：① 若你认为句子偏宽 → 我可按你给定文案改 Release body（`gh release edit --notes-file`），或在 rc.2 补一层顶层入口守卫（把 34 面次也降到 0）；② 若你认为 scope 已由 "choice-set container" 语境限定 → 维持，我仅在回执留痕。

## 偏差登记

**(a) dist-tag = `rc`（任务书写 `beta`）** —— 见结论段；机制 `51bc1fd` 推导，`latest` 未动；**待你一句话决定是否补 `beta` 别名**。
**(b) tag ≠ main tip** —— tag 锚 bump commit `4a2d258`（O-2 纪律），其后任务书/批准两个 docs 提交使 main tip = `00c2328`。
**(c) 干净 pack 需先 build** —— 已按纪律执行（先 `npm run build` 再 `npm pack`），未误报 8 文件基线。
**(d) 上一轮挂账结转**：O-2（tag==version）**本版已达成并有清单项**；G-1 新版本路径**本版补齐真实面**；**O-1（`ci.yml` 两处同源中文注释，Han=48）仍未处理**（`ci.yml:37/:67`）——任务书本次称 "workflows CJK = 0"，我实测 **`release.yml` = 0 但 `ci.yml` = 48**，如实登记（未改）。

## 未实测项（如实标注）

| 项 | 状态 | 原因 |
|---|---|---|
| 短路「失败重跑」路径的真实闭环 | **未实测（真实面）** | 需要一次真的失败 run；本轮成功路径 + 上一轮桩面矩阵（S1 job=FAIL）覆盖，**不造失败** |
| 顶层容器守卫（若采纳建议 ①） | 未做 | 属代码改动，超出发布者职权 |
| `beta` dist-tag 别名 | **未做** | 待你授权（不在任务书字面内，避免自行裁决） |
