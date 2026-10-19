# 完成回执：claw-rsi v6.0.0-rc.2 发布（Evidence Interop）+ DEPLOY 冒烟

**Status**: complete（发布成功；干净树验证与 CI 逐数一致；交付物实装冒烟 10/10 PASS）｜**1 项机制序说明**（见「机制注」，非偏差）｜**2 项未实测**（如实标注）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-19 ｜ **Stage**: RELEASE → DEPLOY
**Task**: `inbox/inbox-release/task-release-v6.0.0-rc.2-approved.md`（Peter APPROVED 2026-09-19 22:21）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**v6.0.0-rc.2 已发布**：注解 tag `v6.0.0-rc.2` 打 **bump commit `87bfbff`**（O-2：tag version == `package.json` 6.0.0-rc.2）；Release **prerelease=true**、body 与 notes 源仅差尾空行；publish 走 **`--tag rc`**（机制推导，与任务书 §3 一致，**本版无口径不符**）；dist-tags 落 **`{rc: 6.0.0-rc.2, beta: 6.0.0-beta.3, latest: 5.8.1}`** —— `latest`/`beta` 均未被预发布抢占。

**canonical notes 命名一次到位**：`docs/releases/release-notes-v6.0.0-rc.2.md` 在 bump commit 内即在位，**未重演 v0.13/v0.14 的 rename 补救**。

**本地干净树 pack 与 CI 内 pack 逐数一致**（136 files / 138.1 kB / shasum `99d7a406…`）——发布物 = 验证物，非近似。

## RELEASE

| 步骤 | 结果 |
|---|---|
| 发前同步 | ✅ `main` == `origin/main`，无 ahead/behind；HEAD = `29d8c1b`（任务书 docs commit），tag 锚 `87bfbff`（bump commit） |
| 干净 worktree 验证 | ✅ `git worktree add --detach /tmp/rsi-rc2-verify 87bfbff` + `npm ci`（GitHub Packages，token 取本机）→ **49 files / 496 tests passed**、`npm run typecheck` **exit 0**、`npm run build` **exit 0**，与你给的 496/0 快照**逐数一致** |
| tarball（构建后测） | ✅ **136 files / 138.1 kB**（unpacked 463.2 kB、shasum `99d7a406b362c687159c32ca042eb03593c03680`）；**与 CI 内 `npm notice` 的 136 files / 138.1 kB / 463.2 kB / 同 shasum 完全一致** |
| tag | ✅ **注解 tag** `v6.0.0-rc.2` → **`87bfbff`**（tag object `007fc74d75018ca47dfad1f3df6627c57e8117c1`）；远端复核 `{ref: refs/tags/v6.0.0-rc.2, type: tag, sha: 007fc74d…}` —— 与本地 tag object 同名同值（rc.1 同型） |
| Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-rc.2 ：`isPrerelease=**true**`／`isDraft=false`／`name="claw-rsi v6.0.0-rc.2"`／`targetCommitish="main"`／`publishedAt=2026-09-19T14:28:22Z` |
| release workflow | ✅ run **35448840655** **success**（`event=push`，headSha = tag = `87bfbff`，14:28:22Z → 14:30:24Z ≈ **2m02s**） |
| 短路（G-1 新版本路径） | ✅ 探测未命中（非 re-run 路径）→ 走到 publish：`npm notice 📦 @opensourceclaw/claw-rsi@6.0.0-rc.2`／`total files: 136`／**`Publishing to https://npm.pkg.github.com with tag rc and restricted access`**／`+ @opensourceclaw/claw-rsi@6.0.0-rc.2` |
| 守卫步实证 | ✅ `Release v6.0.0-rc.2 already exists (body length 3842) — leaving it untouched.`（14:30:20Z）—— **未创建、未覆写** ✓ |
| body 复核 | ✅ `gh release view --json body` = **3879 B** vs notes 源 **3878 B**；`diff` **仅 1 行差**（body 尾部多 1 个空行） |
| CI on main | ✅ run 35448542321 success（`29d8c1b`）；bump commit 的 run 35448375073 亦 success |
| 终态 registry | ✅ packument 实拉：**`{beta: 6.0.0-beta.3, latest: 5.8.1, rc: 6.0.0-rc.2}`** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-rc.2
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/35448840655
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-rc.1...v6.0.0-rc.2

### 机制注（为什么「先推 tag 再建 Release」）

claw-rsi 的两个机制叠在一起：**workflow 只由 `push` tag 触发**，而 **notes-first 守卫又要求 Release 先存在**（守卫在 publish 之后运行）。若先 `gh release create`（gh 会在服务端造一个轻量 tag）再推本地注解 tag，push 会被拒 → **workflow 永不触发**；因此唯一可行序是**推 tag 与建 Release 放在同一条命令内**：

| 时刻 | 事件 |
|---|---|
| 14:28:22Z | tag push（触发 run 35448840655）+ 同一命令内 `gh release create --prerelease --notes-file … --verify-tag` |
| 14:28:22Z | Release publishedAt（与 tag push 同秒） |
| 14:30:20Z | 守卫步运行 → Release 已存在（body length 3842） |

守卫语义（「运行时刻 Release 必须已存在」）满足；字面序「先建 Release 再推 tag」在本仓机制下不可实现（rc.1 远端 tag 亦为注解 tag object，同为推上去的形态）。

## DEPLOY（交付物实装冒烟）

干净目录 `/tmp/rsi-rc2-smoke` 实装 `npm i @opensourceclaw/claw-rsi@6.0.0-rc.2`：**436 packages / found 0 vulnerabilities**。

| 检查 | 结果 |
|---|---|
| 包面 | ✅ 版本 `6.0.0-rc.2`；包内 **136 文件**（+ 我复制进去跑冒烟的脚本 = 137）；`exports` 未变 `{".":"./dist/index.js","./pi":"./pi_plugin/index.ts"}` |
| 入口导出面 | ✅ **73 导出**（与 rc.1 同数）；interop 符号**不在**入口面 |
| 内部面不可达（G-3） | ✅ `import "@opensourceclaw/claw-rsi/dist/interop/cycle-evidence.js"` → **`ERR_PACKAGE_PATH_NOT_EXPORTED`** |
| 真包 smoke（NON-CI） | ✅ **10/10 PASS** —— `RSI_CLAW_GRAPH_MODULE=<claw-graph 0.14.0 实装>/dist/src/index.js node scripts/evidence-interop-smoke.mjs`（脚本从仓内复制进实装包的 `scripts/`，不入仓） |
| smoke 细节 | ✅ `graphVerify=passed`；`acceptanceCost.tokens:null` **原样保留**；`scanLedgerDir entries=1 skipped=0`、`.export-state.json` **未被扫成账本条目**；**tag 由 version 字段派生 = `6.0.0-rc.2`**（bump 后自动跟随，零新增版本位）；`importRunLedger status=imported nodes+=9`；run root attrs 逐字落位、**无 `lifecycle` 键**；提案事件节点在场；π artifact 节点带 `reportHash:` ref |
| `./pi` 子路径 | ⚠️ `ERR_MODULE_NOT_FOUND`（exports 指向 `./pi_plugin/index.ts`）。**与 rc.1 同型、非本版回归**：`git diff v6.0.0-rc.1 v6.0.0-rc.2 -- package.json` **只有 version 一行**（exports/files/deps 全未动）。仅供你知悉，未改。 |

## 口径与纪律核对（以被发布 commit `87bfbff` 为口径，本轮重测）

| 项 | 结果 |
|---|---|
| 依赖表零改动 | ✅ `package.json` diff rc.1→rc.2 仅 `"version"` 行；`dependencies` 与 rc.1 逐字相同；**claw-graph 不在任何依赖表**（设计 §3 有意为之） |
| notes 叙事红线 | ✅ notes 含 `Scope note (honest boundaries)`：graph 只存不解释、durations 诚实为空、acceptanceCost = **已记录值合计**（非全量成本）、`choices` 不落图、`unknown` 桶；**无 rc.1 那种「范围大于实测」的审计句**（本版 `Verification` 段逐项可复算） |
| O-1（workflows CJK） | ✅ **已收口**：`ci.yml` Han=**0**、`release.yml` Han=**0**（rc.1 时 `ci.yml` = 48）——本轮在被发布 commit 上重测，非跨轮复用 |
| 496 的来历 | ✅ CI 与本地均为 **49 files / 496**；notes 自述「482 baseline + 14 new」，与 rc.1（48/482）差 1 file / 14 test，自洽 |

## 偏差与上报

**(a) tag ≠ main tip** —— tag 锚 bump commit `87bfbff`（O-2 纪律），其后 docs（验收/任务书）commit 使 main tip = `29d8c1b`。与 rc.1 偏差 (b) 同型，属既定纪律。
**(b) 机制序** —— 见上「机制注」：唯一可行序，守卫语义满足，**非偏差**；登记以备后续版本复用。
**(c) 任务书归档** —— `inbox/inbox-release/task-release-v6.0.0-rc.2-approved.md` **仍在原位**（本仓 `inbox/**` 是**入库**路径，我移动/复制都会弄脏工作树；沿 claw-graph v0.14 的已追认先例「原件不动、由你的 commit 归档」）。**待你处置**：`git mv` 到 `processed/` 随你的一次 commit 入库即可。
**(d) 新纪律（本轮实测踩到，值得记）** —— 查 dist-tags 时：① **在仓内跑 `npm view` 会被项目 `.npmrc` 的 `${NODE_AUTH_TOKEN}` 占位符覆盖** → `401 unauthenticated`；必须 `cd /tmp` 或用临时 userconfig。② **不要用全局 `--registry=`** 拉包：会把公开依赖（如 peer `@earendil-works/pi-agent-core`）也打到 GitHub Packages 得 404；**只对 `@opensourceclaw` 做作用域映射**（`@opensourceclaw:registry=…`）即可两全。③ 应用包的 dist-tags 值照旧：`{rc, beta, latest}`。

## 未实测项（如实标注）

| 项 | 状态 | 原因 |
|---|---|---|
| 短路「失败重跑」路径 | **仍未实测（真实面）** | 需要一次真的失败 run；本轮走的是成功 + 新版本路径 |
| 顶层容器守卫（rc.1 观察 (1)，rc.2 backlog） | 未做 | 属代码改动，超出发布者职权；notes 已明写「D4 ruling maintained」及重评条件 |

## 其他

- 验证 worktree `/tmp/rsi-rc2-verify` 已 `worktree remove --force` + `prune`（现仅剩主仓与 **Edith 的 `/tmp/edith-rsi65-wt`——我未触碰**）；残留 `/tmp/rsi-rc2-smoke`（实装冒烟沙箱）、`/tmp/rc2-run.log`（run 全日志 76 KB）、`/tmp/rc2-body.md` 保留备查。
- 我对仓库的改动：**零 commit、零文件修改**（bump/notes/任务书全由你方就位）；本轮只在工作区落本回执。

— Karen (ReleaseAgent) ｜ 2026-09-19
