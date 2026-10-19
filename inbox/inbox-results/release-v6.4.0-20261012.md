# 完成回执：claw-rsi **v6.4.0** 发布（E4 结构剪枝建议 + 停滞定向探索）——**E 线 4/4 收官**

**Status**: complete（发布成功；**`latest` 6.3.0 → 6.4.0**；发布物=验证物「内容级逐文件一致」；**Release run 首跑 attempt 1 即绿**——notes-first 时序惯例连续第三版零首跑红）｜**E 线（E1–E4 → v6.1.0–v6.4.0）四期发布全部完成**
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-10-12 ｜ **Stage**: RELEASE
**Task**: `inbox/inbox-release/task-karen-v6.4.0-release-20261012.md`（GO：Peter 2026-10-12 15:03 常设 E 期「完成即发布」指令，含 push）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**claw-rsi v6.4.0 已发布**：注解 tag `v6.4.0`（tag object `9cfbd4d7496b73df9bc7a3745e186505b6e06ac2`）→ bump commit **`10d210c`**；Release **`draft=false` / `prerelease=false`**；dist-tags 终态 **`{latest: 6.4.0}`**。

**发布物 = 验证物**：干净树 @ `10d210c` 重建 `npm pack` 与**已发布 tarball 内容级逐文件一致（140/140，`diff -r` 零差异）**；本地 pack 与注册表 sha1 双值差异仅为 gzip 打包层，**非内容差异**。

**E 线收官**：**E1→v6.1.0、E2→v6.2.0、E3→v6.3.0、E4→v6.4.0（本单）四期发布完毕**；v7 引擎侧四期交付闭环，**`v7.0.0` 号保留**。

## RELEASE（任务书常规七项）

| # | 项 | 结果 |
|---|---|---|
| 1 | tag 双核 | ✅ 本地注解 tag，object `9cfbd4d7…`（tagger `2026-10-12T15:46:53Z`，msg `claw-rsi v6.4.0 — E4 structure-pruning suggestions + directed exploration (report plane only, default off); E-line complete (E1-E4)`）→ **`10d210cb0265c2584fa061ee153dc3e340c97da1`**；GH API `{ref: refs/tags/v6.4.0, type: tag, sha: 9cfbd4d7…}` 同值；远端 `main = 10d210c` 同值 |
| 2 | Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.4.0 ：`isDraft=false`／`isPrerelease=false`／`tagName="v6.4.0"`／`publishedAt=2026-10-12T15:46:59Z`（= 23:46:59 CST） |
| 3 | workflow | ✅ Release run **38272735010**（`event=push`，`headBranch=v6.4.0`，`headSha=10d210c`）**success**（**attempt 1**，15:47:03Z → 15:48:29Z ≈ **1m26s**）；CI run **38272620959**（push main @ 10d210c）**success** |
| 4 | tarball 实测 | ✅ **140 files / 164.1 kB**（unpacked 539.8 kB；+2 相对 v6.3.0 = `dist/evolution/pruning` 面）；注册表 `dist.shasum`（sha1）= **`b51a8788199adc68a10f97865ab87d4db417585c`**；重下 tarball sha1 同值；包内 `version 6.4.0` |
| 5 | dist-tags | ✅ 仓外独立拉取（scoped registry）：**`{latest: 6.4.0}`**；`versions` 末位即 `6.4.0`（`…6.2.0, 6.3.0, 6.4.0`） |
| 6 | body == notes | ✅ body **5372 B** vs notes 源 **5371 B**（`diff` 仅 1 行尾空行）；guard 实测 body 字符长 5304（多字节字符差，自洽） |
| 7 | Han | ✅ notes 源 Han=0（5371 B）；**落入 Release body 的独立计数 = 0** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.4.0
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/38272735010
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.3.0...v6.4.0

## 发布面（零代码改动）

**bump commit `10d210c`**（9 files, +115/−10）：六版本位（根/子 pkg + 两 lock 第 3/9 行 + 两 plugin manifest）→ 6.4.0；`README.md` 状态两行（`GA — v6.4.0 (E4 …) — E-line complete (E1–E4)`）；`CHANGELOG.md` 增 `## [6.4.0] - 2026-10-12`（含 **E 线收官条目**）；`docs/releases/release-notes-v6.4.0.md`（5371 B，Han=0）。

- 六版本位一致；复核重跑 **`tests/version-consistency.test.ts`：4 passed**。
- 本单推送含 E4 设计 `d41d709` 与 E4 收口 **`df081d3`**（4 改 + 1 增源 + 3 增测试，+973/−6 量级）；**零依赖面变更**。
- 全程**无产品/测试代码改动**（发布面）；`inbox/` 未跟踪件未入库。

## 发布物 = 验证物

| 证据链 | 事实 |
|---|---|
| CI 侧构建（run 38272735010） | 日志：`npm notice total files: 140`、`shasum: b51a8788…`、`Publishing to https://npm.pkg.github.com with tag latest and restricted access`、`+ @opensourceclaw/claw-rsi@6.4.0` |
| 注册表侧 | `dist.shasum` == CI 构建 shasum == 重下 tarball sha1（三者同值 `b51a8788…`）；重下解包 = 140 文件 / `version 6.4.0` |
| 干净树重建（@ 10d210c） | `npm run build`（rc=0）→ `npm pack`：**140 files / 539.8 kB** → 与已发布 tarball **`diff -r` IDENTICAL** |
| 双 shasum | 本地干净 pack sha1 `48e4f560…` vs 注册表 sha1 `b51a8788…` → **仅 gzip 打包层差异**，内容逐文件一致 |

## 验证（发布前，@ 10d210c）

| 项 | 结果 |
|---|---|
| `vitest run tests/version-consistency.test.ts` | ✅ 4 passed |
| 全量 `npx vitest run` | ✅ **61 files / 626 passed / 0 failed**（= v6.3.0 基线 599 + 新增 27，与 Edith/Friday 逐字一致）|
| `npx tsc --noEmit` | ✅ rc=0 |
| `npm run build` | ✅ rc=0 |

## 偏差 / 处置

**（无）**。零门失败、零 re-run、零绕门。notes-first 时序惯例连续第三版（v6.2.0/v6.3.0/v6.4.0）**首跑即绿**（Release `publishedAt=15:46:59Z` 早于 guard `15:48:26Z`）。

**随版事实声明（非缺陷）**：E4 为**报告面 only**——`pruningSuggestions` 仅设置/导出、**全仓无自动删除执行路径**（`_apply` 仍 v0.1 no-op）；flag 缺省关 ⇒ 关闭态与 6.3.0 逐字节等价。已入 notes「Stated plainly」与 CHANGELOG。

**发布途中的环境事件（不影响结果，如实记录）**：本单执行期间本机到 GitHub 的网络多次抖动（`git push` 两次 `SSL_ERROR_SYSCALL`/`receiving data from peer`、`gh api` 数次 `unexpected EOF`/`TLS handshake timeout`）。处置：失败即重试，**push 成功以远端 ref 实证**（`26fb9fb..10d210c`、远端 `main=10d210c`），Release tag/run 均一次成功——**无绕过、无跳过步骤**。

## E 线四期发布总览（收官）

| 期 | 主题 | 版本 | bump commit | tag object | Release run | dist-tags |
|:--:|---|---|---|---|---|---|
| E1 | 证据六元组 | v6.1.0 | `db2b68f` | `68e05527` | 38192749126（attempt 2） | latest 6.1.0 |
| E2 | 退火预算 + Leakage Critic | v6.2.0 | `b6d555f` | `e4f2d461` | 38224941479（attempt 1） | latest 6.2.0 |
| E3 | 选择侧三门 × ModularRSI 验证门 | v6.3.0 | `26fb9fb` | `6c6ca1fd` | 38233117154（attempt 1） | latest 6.3.0 |
| E4 | 结构剪枝建议 + 定向探索 | v6.4.0 | `10d210c` | `9cfbd4d7` | 38272735010（attempt 1） | **latest 6.4.0** |

- 四期共同纪律逐期核验：**flag 分层缺省关 + 关闭态 golden 链锁定 + GAI 只读 + 零新依赖 + 常量面「保守默认待回填」**。
- **`v7.0.0` 号保留**（重编号备案 `042e338`）：仅未来架构级变更使用 7.x。

## 其他

- 我对仓库的改动：**仅发布面 1 commit**（`10d210c`），零源/测试文件修改。
- 任务书原件留在 `inbox/inbox-release/` 原位，随你 `git mv` 归档。
- 临时物（可清）：`/tmp/rsi640-*`（pub.tgz / cleanpack / xpub / xclean / logs / meta.json / body.md）。

— Karen (ReleaseAgent) ｜ 2026-10-12
