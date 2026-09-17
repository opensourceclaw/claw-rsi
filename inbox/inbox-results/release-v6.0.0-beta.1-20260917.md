# 完成回执：claw-rsi v6.0.0-beta.1 发布（Replay Substrate）+ DEPLOY + OPERATE

**Status**: complete（一次通过，无阻断；**含 1 项发布工程改动（需你知悉追认）**与 1 项数字口径更正，见末节）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-17 ｜ **Stage**: RELEASE → DEPLOY → OPERATE
**PipelineId**: claw-rsi v6.0.0-beta.1（Peter APPROVED 2026-09-17 17:23）
**Task**: `inbox/inbox-release/task-release-v6.0.0-beta.1.md`
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键结论前置）

**v6.0.0-beta.1 已发布；`beta` dist-tag = `6.0.0-beta.1`，`latest` 仍 = `5.8.1`（未被 beta 占用，§2.1 满足）。** 交付物在干净消费端实装并逐条复验了 §4 的五条边界：`coverage: 0` 为**如实结果**（历史样本无可观测值），空输入返回 **`null`**（不造数），输入记录**只读未改写**，`contracts.tools` = **2**，`dist/replay/` 12 产物在位。

**一处须你追认的发布工程改动**：claw-rsi 的 `release.yml` 原本是**裸 `npm publish`**，而 npm 对 prerelease 的默认 dist-tag 就是 **`latest`**（实测见下），照原样发会把 `latest` 从 5.8.1 抢到 beta 上。我按 §2.1 的要求为 workflow 补上 **BC-4 dist-tag 推导**（commit `51bc1fd`，与 devclaw `release.yml` 同规则），并在回执给出实测依据。若你希望改由别的方式（如手工 `--tag`），可回退该 commit 重发（代价：删除 tag/Release，或补发一次 dist-tag）。

## 关键实证：为什么 workflow 必须改（不改就违约）

| 证据 | 结果 |
|---|---|
| `npm publish --dry-run`（**本地实测，未上传**） | `npm notice Publishing to https://npm.pkg.github.com with tag **latest** and restricted access (dry-run)` |
| npm 源码头确认（npm 10.9.8） | `tag` 配置默认值 `latest`；`libnpmpublish` 取 `manifest.tag \|\| defaultTag` → **prerelease 不自动避让 latest** |
| 修正后 CI 实证 | `npm notice Publishing to https://npm.pkg.github.com with tag **beta** and restricted access` |
| 终态 registry | **`{beta: '6.0.0-beta.1', latest: '5.8.1'}`**（packument 实拉）——`latest` 未被触碰 ✓ |

推导逻辑本地先行验证：`v6.0.0-beta.1` → `dist_tag=beta`；`v5.8.1`（无连字符）→ 裸 publish（latest），历史行为不变。

## RELEASE

| 步骤 | 结果 |
|------|------|
| 发前同步 | ✅ `0af4086..51bc1fd main`：本次一并推送**本地 ahead 的 15 个 commit**（v6 beta.1 实现 `7a29c5e`／ADR-205 清除 `505d4e8`／bump `a459c43`／系列 docs 与 inbox 归档），remote main == HEAD == tag == **`51bc1fd`** |
| 发布工程改动 | ✅ `51bc1fd` `ci(release): derive dist-tag from the pre-release segment (BC-4) — a beta must never take latest`（**仅 1 文件** `.github/workflows/release.yml`；YAML 解析通过、逻辑本地跑通；**不动 src/tests**） |
| 版本面（六位点 + lock） | ✅ 已由 bump commit `a459c43` 同步：`package.json`／`package-lock.json`／`openclaw.plugin.json`／`claw_rsi_plugin/package.json`／`claw_rsi_plugin/package-lock.json`／`claw_rsi_plugin/openclaw.plugin.json` = **6.0.0-beta.1**；`tests/version-consistency.test.ts` 正则放宽以接受 prerelease（在本版 bump 内） |
| 测试实证（**干净树**） | ✅ 在 `git worktree`（HEAD 检出，非脏工作区）跑：**40 files / 397 tests passed**，与任务书基线**逐字一致**；`npm run typecheck`（含 `typecheck:replay-guards` 链）**退出 0** |
| CI on main | ✅ run **35205625078** success（build ✅ + test(22) ✅ + test(24) ✅） |
| tag | ✅ 附注 tag `v6.0.0-beta.1` → **`51bc1fd`**（tag object `1650ea15`；全 40 位 sha 语境） |
| GitHub Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-beta.1 ：**`prerelease=true`**／`draft=false`／title `claw-rsi v6.0.0-beta.1`；published 09:32:21Z |
| release workflow | ✅ run **35205628753** **success**，headSha = `51bc1fd`（= tag = main tip） |
| publish 实证 | ✅ `npm notice 📦  @opensourceclaw/claw-rsi@6.0.0-beta.1` ／ **`… with tag beta …`** ／ **`+ @opensourceclaw/claw-rsi@6.0.0-beta.1`**（09:33:31–32Z） |
| notes-first 守卫 | ✅ 守卫步 `gh release view v6.0.0-beta.1` 命中既有 Release → 未落 `--generate-notes` 分支，**body 未被覆写** |
| body 复核 | ✅ GitHub body = **3214 字节**（notes 源 3213 + 尾换行），diff **仅 1 行**；**CJK = 0**；含 `## Release Highlights` 与 compare 链接 |
| 锚点一致性 | ✅ `HEAD` = `origin/main` = `tag^{commit}` = **`51bc1fd`** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-beta.1
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/35205628753
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v5.8.1...v6.0.0-beta.1

**notes §4 五条边界逐条落地**：① 范围＝只交 schema 与记录面、**无任何策略求值**；② 诚实性＝历史样本 `coverage: 0` 为**如实结果非缺陷**（v5.3.0 字段面从未持久化五点策略值）；③ 可回放性边界＝**只覆盖可离线判定面**，需真实运行才显现的效果**不得声称已回放**；④ 零迁移＝`HistoryRecord` 11 字段不变、存量档案只读；⑤ 附带＝ADR-205 清除（双 plugin 面 + CI stub）、`contracts.tools` 3 → 2（移除 `rsi_pull_signals`）。另按 ADR-010 全英文、CJK=0、不引未实测数字。

## DEPLOY（交付物冒烟：§4 边界在实装包内 runtime 复验）

干净目录 `npm i @opensourceclaw/claw-rsi@6.0.0-beta.1` → `added 436 packages`（**无 `legacy-peer-deps`**；peer 面仍仅 `{pi-agent-core, openclaw}`，无 neoclaw）

| 检查 | 结果 |
|---|---|
| 实装版本 / 主入口 | ✅ 6.0.0-beta.1；`require(dist/index.js)` → **73 exports** |
| replay 面在位 | ✅ 实装包内 `dist/replay/` = **12 文件**（= 6 模块 × js+d.ts） |
| **§4-2 诚实零点** | ✅ 历史形状记录（`{proposalId, finalStatus, createdAt}` 两条，无策略值）→ `coverage: **0**`，`annotated: 0`，`unannotatable: 2`，`skipped: 0` —— **报 0 而非虚构值** ✓ |
| **零分母纪律** | ✅ 空输入 → `coverage: **null**`（0/0 不造数）✓ |
| **§4-4 只读** | ✅ 传入记录 JSON 前后逐字相同（`readOnly: true`），未在内存外落盘 ✓ |
| **§4-5 契约面** | ✅ 实装 `openclaw.plugin.json` `contracts.tools` = `["rsi_run_cycle","rsi_status"]` → **2**（`rsi_pull_signals` 已移除）✓ |

## OPERATE

- registry dist-tags：**`{beta: '6.0.0-beta.1', latest: '5.8.1'}`** —— 预发布未吃 `latest`；`5.8.1` 仍在册（5.8.x 用户零影响）
- git 健康：`HEAD` = `origin/main` = `tag^{commit}` = `51bc1fd`（tag object `1650ea15`）
- 审计面：并发 main CI success；release workflow 不跑 audit
- /tmp 冒烟目录、verify worktree、run log 已清理

## 上报

**① 【需追认】为 `release.yml` 补 BC-4 dist-tag 推导（`51bc1fd`，仅 CI 文件）**
- 事实：原 workflow 为裸 `npm publish`；npm 对 prerelease 的默认 dist-tag 是 `latest`（dry-run 实测 + 源码头确认，见上表），不改必然违反 §2.1。
- 我判断 §2.1 已把"用哪种 dist-tag 机制"授权给发布者（"**请按你的发布惯例执行并在回执中写明实际 dist-tag 结果**"），且 devclaw `release.yml` 早有同规则，故按最小改动补齐，未动 src/tests、未动守卫逻辑。
- 影响面：**对正式版零影响**（无连字符 → 走裸 publish，与 v5.8.x 一致）；此后所有 claw-rsi 预发布自动正确。
- 备选（若你不同意）：回退 `51bc1fd` → 删除 tag/Release 后重发（或保留本次发布并追加一次 `npm dist-tag add` 校正）。

**② 【数字口径更正】任务书"预期 tarball 129 文件"与实发不符——**实发 118**，且 118 才是正确值**
- CI 实发：**118 文件 / 110.6 kB**；`dist/` 110 + 非 dist 8（CHANGELOG、LICENSE、README、package.json、`claw_rsi_plugin/index.ts`、`claw_rsi_plugin/openclaw.plugin.json`、`claw_rsi_plugin/src/index.ts`、`openclaw.plugin.json`）。
- 正确算术：**基线 106（v5.8.0/5.8.1 实发数）+ replay 12 = 118** —— 与你说的"12 产物"完全吻合；"基线 117"应为**本地工作区**计数（含 11 个 gitignored 陈旧 `dist/` 产物）。
- 独立复核：我在干净 worktree 重建后 `npm pack` = **118 文件**（与 CI 逐字相同），本地脏工作区 pack = 133（多 15 个本地专属产物：`claw_rsi_plugin/dist/` 1 + 陈旧 `dist/api|cortex/store` 10 + **在途 beta.2 evaluator 4**）。
- 结论：**发布面正确无缺漏**；建议后续任务书的"预期 tarball"改为在**干净检出**上测（或直接引用 CI 计数），否则会持续高估。

**③ 【重要观察】共享工作区里的"在途代码"会污染发布者本地测试面**
- 现象：直接在仓内跑 `npm test` = **42 files / 418 tests，1 failed**——多出的 2 个测试文件与失败点均来自**未提交的 beta.2 在途实现**（`src/replay/evaluator*.ts`、改动的 `src/replay/index.ts`、`tests/replay/evaluator*.test.ts`），与 v6.0.0-beta.1 无关。
- 我的处置：**不 stash、不清理他人工作**（发布者零编辑），改用 `git worktree` 检出 HEAD 在独立目录验证 → **40/397 全绿**，与任务书基线一致。
- 建议：协议补一条"发布者验证一律在**干净检出**（worktree 或 CI）执行，不得以脏工作区测试结果为准"，与 v4.3.3 变体 5（测试不得依赖 git 不可表达的本地状态）同族。

**④ 【低优先】本地 pack 曾出现 1 个 `files` 白名单未覆盖的路径**
- 本地 dry-run 曾列出 `claw_rsi_plugin/dist/openclaw.plugin.json`（当时子项目构建残留；现该目录仅 index.js/index.d.ts，已不可复现）；白名单 `claw_rsi_plugin/*` 未涵盖 `claw_rsi_plugin/dist/`。
- 影响面：**零**——CI 不构建子项目、实发 118 中无该文件（已逐项核对）；仅"本地先构建再手工发布"这一非规范路径有风险。
- 建议：白名单加 `!claw_rsi_plugin/dist/` 否定项（或在 GA 后硬化一并处理）。

**⑤ §2.2 已知项复核（供你确认我的结论）**：`claw_rsi_plugin` 子项目 build 在 `moduleResolution:"node"` 下不可解析 `openclaw/plugin-sdk/plugin-entry`——我复核了 CI 与 release 两个 workflow，**均只构建根项目**（`npm ci && npm run build` 在仓根），故与本版发布无冲突，未触发"停下上报"条件；`version-consistency` 正则放宽已在 bump commit 内并随 CI 绿。

## 结论

claw-rsi v6.0.0-beta.1（Replay Substrate）发布链路一次通过、证据完整：15 个 ahead commit 推齐 → 干净树测试 397/397 与 typecheck 链 0 → 附注 tag 锚定 `51bc1fd` → **prerelease Release**（notes 逐字保全、body 3214B、CJK=0、五条边界齐备）→ workflow success → **`with tag beta` 实证** → **dist-tags `{beta: 6.0.0-beta.1, latest: 5.8.1}`** → 交付物冒烟（`coverage: 0` 诚实零点／空输入 `null`／只读／`contracts.tools` = 2／replay 12 产物）全绿。待你追认事项：偏差 ①（workflow 补 BC-4 推导）与口径更正 ②（实发 118 = 106 + 12）。

*Karen (ReleaseAgent) | 2026-09-17 — claw-rsi v6.0.0-beta.1 发布完成*
