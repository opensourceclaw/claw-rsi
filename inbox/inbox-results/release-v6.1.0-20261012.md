# 完成回执：claw-rsi **v6.1.0** 发布（E1 证据六元组）

**Status**: complete（发布成功；**`latest` 6.0.0 → 6.1.0**；发布物=验证物「内容级逐文件一致」；**1 项门失败已按门文档化路径恢复**——notes-first guard 首跑红 → re-run 绿，根因发布者侧时序、非产品缺陷）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-10-12 ｜ **Stage**: RELEASE
**Task**: `inbox/inbox-release/task-karen-v6.1.0-release-20261012.md`（GO：Peter 2026-10-12 09:26 webchat「同意」→ `peter-release-approval-v6.1.0-20261012.md`）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**claw-rsi v6.1.0 已发布**：注解 tag `v6.1.0`（tag object `68e0552763fa2d596336b02ff7505b882661d86e`）→ bump commit **`db2b68f`**；Release **`draft=false` / `prerelease=false`**；dist-tags 终态 **`{latest: 6.1.0}`**。

**发布物 = 验证物**：干净树 @ `db2b68f` 重建 `npm pack` 与**已发布 tarball 内容级逐文件一致（136/136，`diff -r` 零差异）**；本地 pack 与注册表的 **sha1 双值差异仅为 gzip 打包层**（仓惯例：每版记录双 shasum），**非内容差异**。

## RELEASE（任务书常规七项）

| # | 项 | 结果 |
|---|---|---|
| 1 | tag 双核 | ✅ 本地注解 tag，object `68e0552763fa…`（tagger `2026-10-12T01:37:38Z`，msg `claw-rsi v6.1.0 — E1 evidence six-tuple (candidateEvidence flag, default off)`）→ **`db2b68fe34b4e7b5fd069ac6200f2d9c180c9be9`**；GH API `{ref: refs/tags/v6.1.0, type: tag, sha: 68e05527…}` 同值；远端 `main = db2b68f` 同值 |
| 2 | Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.1.0 ：`isDraft=false`／`isPrerelease=false`／`tagName="v6.1.0"`／`publishedAt=2026-10-12T01:48:35Z`（= 09:48:35 CST） |
| 3 | workflow | ✅ run **38192749126**（`event=push`，`headBranch=v6.1.0`，`headSha=db2b68f`）**success**（**attempt 2**，03:32:23Z → 03:33:46Z ≈ 1m23s；attempt 1 红见「偏差」）；CI run **38192614439**（push main @ db2b68f）success |
| 4 | tarball 实测 | ✅ **136 files / 141.4 kB**（unpacked 470.5 kB）；注册表 `dist.shasum`（sha1）= **`8702121cdddc5153d0b796a33497ac76b1796718`**；从注册表**重下** tarball（sha256 `bcf9d54ecb018ca05720d7842ba239d01543caad3acdcc15beacb266b53f345f`）== 留档；包内 `version 6.1.0` |
| 5 | dist-tags | ✅ 仓外独立拉取（scoped registry `https://npm.pkg.github.com`）：**`{latest: 6.1.0}`**；`versions` 末位即 `6.1.0` |
| 6 | body == notes | ✅ body **4544 B** vs notes 源 **4543 B**（`diff` 仅 1 行尾空行）；guard 实测 body 字符长 4509（多字节字符差，自洽） |
| 7 | Han | ✅ notes 源 Han=0（4543 B）；**落入 Release body 的独立计数 = 0** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.1.0
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/38192749126
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0...v6.1.0

## 发布面（零代码改动）

**bump commit `db2b68f`**（9 files, +98/−10，`chore(release): v6.1.0 version bump six sites + README + CHANGELOG + canonical English notes`）：

| 文件 | 面 |
|---|---|
| `package.json` / `package-lock.json` | 根 manifest（lock 内 2 处 version 位）|
| `openclaw.plugin.json` | 根 plugin manifest |
| `claw_rsi_plugin/package.json` / `package-lock.json` | 子 manifest（lock 内 2 处）|
| `claw_rsi_plugin/openclaw.plugin.json` | 子 plugin manifest |
| `README.md` | badge |
| `CHANGELOG.md` | `## [6.1.0] - 2026-10-12` 条目（在档）|
| `docs/releases/release-notes-v6.1.0.md` | Release notes 源（4543 B，Han=0）|

- 六版本位一致（根 pkg / 根 plugin / 子 pkg / 子 plugin 四 manifest 互等 + 两 lock 与各 manifest 互等）；复核重跑 **`tests/version-consistency.test.ts`：4 passed**。
- 全程**无产品/测试代码改动**；`inbox/` 未跟踪件未入库。

## 发布物 = 验证物（本轮重点）

| 证据链 | 事实 |
|---|---|
| CI 侧构建（run 38192749126 attempt 1） | 日志：`npm notice total files: 136`、`shasum: 8702121c…`、`Publishing to https://npm.pkg.github.com with tag latest and restricted access`、`+ @opensourceclaw/claw-rsi@6.1.0` |
| 注册表侧 | `dist.shasum` = `8702121c…` **== CI 构建 shasum**；重下 tarball 解包 = 136 文件 |
| 干净树重建（我方，@ db2b68f） | 清 `dist` → `npm run build`（rc=0）→ `npm pack`：**136 files / 470.5 kB** → 与已发布 tarball **`diff -r` IDENTICAL** |
| 双 shasum | 本地干净 pack sha1 `f1dcb163…` vs 注册表 sha1 `8702121c…` → **仅 gzip 打包层差异**，内容一致 |

**定性（避免误报红光）**：早前本地 `npm pack` 曾出现 147 文件（多 11 项）。经核，差异**唯一来源 = gitignored `dist/` 陈旧构建残留**——`dist/api/`、`dist/store/`、`dist/cortex/cross_domain.js|.d.ts`、`claw_rsi_plugin/dist/`；这些路径在 `src/` **无对应源**，**新鲜构建不产出**，故已发布包**正确排除**。**非产品差异、非内容差异、非红光。**

## 偏差 / 处置（1 项，已按门文档化路径恢复）

**(a) notes-first guard 首跑红 → re-run 绿**

- **现象**：run `38192749126` attempt 1（01:39:48Z → 01:41:14Z）**唯一红步** = `Require pre-created release (notes-first guard)`；其**前所有步（含 publish）均 success**。红点原文：`##[error]Release v6.1.0 does not exist. Create it first from the in-repo notes file … then re-run.`
- **根因**：**发布者侧时序**——首跑 guard 执行时刻 Release **尚未落位**（Release `publishedAt=01:48:35Z` **晚于** attempt 1 结束 01:41:14Z）。门本身**按设计生效**（缺 Release 即 `::error::` 并失败），非门缺陷。
- **注（口径如实标注）**：GH API 读回 Release `created_at=01:37:38Z`（恰等于注解 tag 的 tagger 时刻），与 guard 在 01:41:11Z 实测「不存在」不自洽；记录为 **API 时间戳回填口径**，本回执**不以其为证据**，改以 `publishedAt` + guard 原文为准。
- **恢复**：严格按 guard 自带文案路径 ——「先由仓内 notes 建好 Release，再 re-run」→ `gh run rerun --failed` → **attempt 2 成功**。attempt 2 日志佐证：publish 步 `@opensourceclaw/claw-rsi@6.1.0 is already published -- skipping publish (re-run path)`（**幂等短路生效，未二次发布**）；guard 步 `Release v6.1.0 already exists (body length 4509) — leaving it untouched`（**未覆盖既有 body**）。
- **定性**：**非产品缺陷、非门缺失、未绕门、未弱化门**；恢复路径即门自带的文档化路径。

## 其他

- 我对仓库的改动：**零 commit、零文件修改**；工作区状态与开工前一致（仅既有未跟踪 `inbox/`、`docs/design/`、`.devclaw/audit/` 件，未触碰）。
- 任务书原件 `task-karen-v6.1.0-release-20261012.md` 留在 `inbox/inbox-release/` 原位（沿 rc/GA「原件不动」惯例），随你 `git mv` 归档。
- 临时物（可清）：`/tmp/rsi610-*`（cleanpack / x-clean / x-loc / x-pub / published / redownload / a1logs / a2logs / body.md）。

— Karen (ReleaseAgent) ｜ 2026-10-12
