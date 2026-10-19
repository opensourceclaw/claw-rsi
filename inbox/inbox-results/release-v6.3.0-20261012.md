# 完成回执：claw-rsi **v6.3.0** 发布（E3 选择侧三门 × ModularRSI 验证门）

**Status**: complete（发布成功；**`latest` 6.2.0 → 6.3.0**；发布物=验证物「内容级逐文件一致」；**Release run 首跑 attempt 1 即绿**——notes-first 时序惯例连续第二版零首跑红）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-10-12 ｜ **Stage**: RELEASE
**Task**: `inbox/inbox-release/task-karen-v6.3.0-release-20261012.md`（GO：Peter 2026-10-12 15:03 常设 E 期「完成即发布」指令，含 push）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**claw-rsi v6.3.0 已发布**：注解 tag `v6.3.0`（tag object `6c6ca1fd144a5abe3f422cb380c12d1c89650373`）→ bump commit **`26fb9fb`**；Release **`draft=false` / `prerelease=false`**；dist-tags 终态 **`{latest: 6.3.0}`**。

**发布物 = 验证物**：干净树 @ `26fb9fb` 重建 `npm pack` 与**已发布 tarball 内容级逐文件一致（138/138，`diff -r` 零差异）**；本地 pack 与注册表 sha1 双值差异仅为 gzip 打包层，**非内容差异**。

**E 线进度**：**3/4 期发布完毕**（v6.1.0 E1 / v6.2.0 E2 / v6.3.0 E3；E4 另案）。

## RELEASE（任务书常规七项）

| # | 项 | 结果 |
|---|---|---|
| 1 | tag 双核 | ✅ 本地注解 tag，object `6c6ca1fd…`（tagger `2026-10-12T09:56:19Z`，msg `claw-rsi v6.3.0 — E3 selection-side gates + ModularRSI domainGuard (dual flags, default off)`）→ **`26fb9fb33b589294a8a63522802b4d64c5d4b5b6`**；GH API `{ref: refs/tags/v6.3.0, type: tag, sha: 6c6ca1fd…}` 同值；远端 `main = 26fb9fb` 同值 |
| 2 | Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.3.0 ：`isDraft=false`／`isPrerelease=false`／`tagName="v6.3.0"`／`publishedAt=2026-10-12T09:56:25Z`（= 17:56:25 CST） |
| 3 | workflow | ✅ Release run **38233117154**（`event=push`，`headBranch=v6.3.0`，`headSha=26fb9fb`）**success**（**attempt 1**，09:56:32Z → 09:57:44Z ≈ **1m12s**）；CI run **38232818189**（push main @ 26fb9fb）**success** |
| 4 | tarball 实测 | ✅ **138 files / 158.5 kB**（unpacked 521.6 kB；v6.3.0 相对 v6.2.0 +2 文件 = `dist/evolution/selection_gates.js|.d.ts`）；注册表 `dist.shasum`（sha1）= **`99e0b558016b5c3bac3d86b32af3aa5656c56b0d`**；重下 tarball sha1 同值；包内 `version 6.3.0` |
| 5 | dist-tags | ✅ 仓外独立拉取（scoped registry）：**`{latest: 6.3.0}`**；`versions` 末位即 `6.3.0`（`…6.1.0, 6.2.0, 6.3.0`） |
| 6 | body == notes | ✅ body **5031 B** vs notes 源 **5030 B**（`diff` 仅 1 行尾空行）；guard 实测 body 字符长 4932（多字节字符差，自洽） |
| 7 | Han | ✅ notes 源 Han=0（5030 B）；**落入 Release body 的独立计数 = 0** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.3.0
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/38233117154
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.2.0...v6.3.0

## 发布面（零代码改动）

**bump commit `26fb9fb`**（9 files, +107/−10）：六版本位（根/子 pkg + 两 lock 第 3/9 行 + 两 plugin manifest）→ 6.3.0；`README.md` 状态两行（`GA — v6.3.0 (E3 selection-side gates + ModularRSI domainGuard)`）；`CHANGELOG.md` 增 `## [6.3.0] - 2026-10-12`；`docs/releases/release-notes-v6.3.0.md`（5030 B，Han=0）。

- 六版本位一致；复核重跑 **`tests/version-consistency.test.ts`：4 passed**。
- 本单推送含 E3 收口 commit **`c544313`**（8 files, +973/−6：`selection_gates.ts` 283 行 + validator/types/index/rsi_loop + 3 测试文件）；**零依赖面变更**。
- 全程**无产品/测试代码改动**（发布面）；`inbox/` 未跟踪件未入库。

## 发布物 = 验证物

| 证据链 | 事实 |
|---|---|
| CI 侧构建（run 38233117154） | 日志：`npm notice total files: 138`、`shasum: 99e0b558…`、`Publishing to https://npm.pkg.github.com with tag latest and restricted access`、`+ @opensourceclaw/claw-rsi@6.3.0` |
| 注册表侧 | `dist.shasum` == CI 构建 shasum == 重下 tarball sha1（三者同值 `99e0b558…`）；重下解包 = 138 文件 / `version 6.3.0` |
| 干净树重建（@ 26fb9fb） | `npm run build`（rc=0）→ `npm pack`：**138 files / 521.6 kB** → 与已发布 tarball **`diff -r` IDENTICAL** |
| 双 shasum | 本地干净 pack sha1 `287e95f5…` vs 注册表 sha1 `99e0b558…` → **仅 gzip 打包层差异**，内容逐文件一致 |

## 验证（发布前，@ 26fb9fb）

| 项 | 结果 |
|---|---|
| `vitest run tests/version-consistency.test.ts` | ✅ 4 passed |
| 全量 `npx vitest run` | ✅ **58 files / 599 passed / 0 failed**（= v6.2.0 基线 565 + 新增 34，与 Edith 验收逐字一致）|
| `npx tsc --noEmit` | ✅ rc=0 |
| `npm run build` | ✅ rc=0 |

## 偏差 / 处置

**（无）**。零门失败、零 re-run、零绕门。notes-first 时序惯例连续第二版（v6.2.0/v6.3.0）**首跑即绿**：Release `publishedAt=09:56:25Z` 早于 guard 执行（09:57:42Z）。

**门骨架先行（随版事实声明，非缺陷）**：E3 门**全关 = 与 6.2.0 E2 OFF 逐字节等价**；`S′`/`δ` 标定源今日「待具备」（`δ`/`β0`/`β1` 为 DESIGN 常量非测量值，`ProposalScorer` 未接线）——门随 `candidateGateInputs` 源喂入唤醒，零门码改动。已落入 notes「Stated plainly」与 CHANGELOG「诚实条目」。

## 其他

- 我对仓库的改动：**仅发布面 1 commit**（`26fb9fb`），零源/测试文件修改。
- 任务书原件留在 `inbox/inbox-release/` 原位，随你 `git mv` 归档。
- 临时物（可清）：`/tmp/rsi630-*`（pub.tgz / cleanpack / xpub / xclean / logs / meta.json / body.md）。

— Karen (ReleaseAgent) ｜ 2026-10-12
