# 完成回执：claw-rsi **v6.5.0** 发布（基线 harness：δ 标定协议 + 噪声地板唤醒）

**Status**: complete（发布成功；**`latest` 6.4.0 → 6.5.0**；发布物=验证物「内容级逐文件一致」；**Release run 首跑 attempt 1 即绿**——网络故障未破时序，guard 在窗口内见到 Release）｜**四步计划第 ① 步仓内落地**
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-10-13 ｜ **Stage**: RELEASE
**Task**: `inbox/inbox-release/task-karen-v6.5.0-release-20261013.md`（GO：Peter 2026-10-12 15:03 常设指令沿用 + 四步计划第 ① 步，含 push）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**claw-rsi v6.5.0 已发布**：注解 tag `v6.5.0`（tag object `878135fa7ff1fd25cd213ec659b58a8efc6a9eff`）→ bump commit **`3d8fac1`**；Release **`draft=false` / `prerelease=false`**；dist-tags 终态 **`{latest: 6.5.0}`**。

**发布物 = 验证物**：干净树 @ `3d8fac1` 重建 `npm pack` 与**已发布 tarball 内容级逐文件一致（146/146，`diff -r` 零差异）**；本地 pack 与注册表 sha1 双值差异仅为 gzip 打包层，**非内容差异**。

## RELEASE（任务书常规七项）

| # | 项 | 结果 |
|---|---|---|
| 1 | tag 双核 | ✅ 本地注解 tag，object `878135fa…`（tagger `2026-10-12T17:02:21Z`，msg `claw-rsi v6.5.0 — baseline harness: delta calibration protocol + noise-floor wake (three-tier delta honesty; defaults byte-identical to E3)`）→ **`3d8fac157486aaa38186b687bde9eec64bfd7ccb`**；GH API `{ref: refs/tags/v6.5.0, type: tag, sha: 878135fa…}` 同值；远端 `main = 3d8fac1` 同值 |
| 2 | Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.5.0 ：`isDraft=false`／`isPrerelease=false`／`tagName="v6.5.0"`／`publishedAt=2026-10-12T17:03:07Z`（= 2026-10-13 01:03:07 CST） |
| 3 | workflow | ✅ Release run **38281557175**（`event=push`，`headBranch=v6.5.0`，`headSha=3d8fac1`）**success**（**attempt 1**，17:02:26Z → 17:03:50Z ≈ **1m24s**）；CI run **38281540691**（push main @ 3d8fac1）**success** |
| 4 | tarball 实测 | ✅ **146 files / 176.4 kB**（unpacked 578.3 kB；+6 相对 v6.4.0 = `dist/replay/{calibrator,calibration-ledger,acceptance-score}` 各 `.js|.d.ts`）；注册表 `dist.shasum`（sha1）= **`59e81e869df5ff800ea106dfca5d3accf579256a`**；重下 tarball sha1 同值；包内 `version 6.5.0` |
| 5 | dist-tags | ✅ 仓外独立拉取（scoped registry）：**`{latest: 6.5.0}`**；`versions` 末位即 `6.5.0`（`…6.3.0, 6.4.0, 6.5.0`） |
| 6 | body == notes | ✅ body **5529 B** vs notes 源 **5528 B**（`diff` 仅 1 行尾空行）；guard 实测 body 字符长 5458（多字节字符差，自洽） |
| 7 | Han | ✅ notes 源 Han=0（5528 B）；**落入 Release body 的独立计数 = 0** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.5.0
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/38281557175
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.4.0...v6.5.0

## 发布面（零代码改动）

**bump commit `3d8fac1`**（9 files, +113/−10）：六版本位（根/子 pkg + 两 lock 第 3/9 行 + 两 plugin manifest）→ 6.5.0；`README.md` 状态两行；`CHANGELOG.md` 增 `## [6.5.0] - 2026-10-13`（含四条 Known limitations）；`docs/releases/release-notes-v6.5.0.md`（5528 B，Han=0）。

- 六版本位一致；复核重跑 **`tests/version-consistency.test.ts`：4 passed**。依赖范围 `vite: ^6.4.0 || …`（lock 第 7192 行）**未动**。
- 本单推送含 harness 设计 `35a8687`、DS_Store 清理 `520e05d`、harness 收口 **`dc947f7`**（3 增源 + 3 改 + 4 增测试，+1199/−10 量级）；**零依赖面变更**。
- 全程**无产品/测试代码改动**（发布面）；`inbox/` 未跟踪件未入库。

## 发布物 = 验证物

| 证据链 | 事实 |
|---|---|
| CI 侧构建（run 38281557175） | 日志：`npm notice total files: 146`、`shasum: 59e81e86…`、`Publishing to https://npm.pkg.github.com with tag latest and restricted access`、`+ @opensourceclaw/claw-rsi@6.5.0` |
| 注册表侧 | `dist.shasum` == CI 构建 shasum == 重下 tarball sha1（三者同值 `59e81e86…`）；重下解包 = 146 文件 / `version 6.5.0` |
| 干净树重建（@ 3d8fac1） | `npm run build`（rc=0）→ `npm pack`：**146 files / 578.3 kB** → 与已发布 tarball **`diff -r` IDENTICAL** |
| 双 shasum | 本地干净 pack sha1 `c6e98848…` vs 注册表 sha1 `59e81e86…` → **仅 gzip 打包层差异**，内容逐文件一致 |

## 验证（发布前，@ 3d8fac1）

| 项 | 结果 |
|---|---|
| `vitest run tests/version-consistency.test.ts` | ✅ 4 passed |
| 全量 `npx vitest run` | ✅ **65 files / 666 passed / 0 failed**（= v6.4.0 基线 626 + 新增 40）|
| `tests/replay` 面单跑 | ✅ 89/89（与 Friday/Edith 逐字一致）|
| `npx tsc --noEmit` | ✅ rc=0 |
| `npm run build` | ✅ rc=0 |

## 随版诚实条目（已入 notes/CHANGELOG，登记待办）

| # | 项 | 内容 | 处置 |
|---|---|---|---|
| ① | **F1 标定器输入序敏感** | block bootstrap 依输入数组序分块 ⇒ 同记录集/同 seed/仅顺序不同 ⇒ δ 不同（Edith 3 seed 实证全不等）；设计 §2.4 的「输入序无效」论证仅评估器层成立 | **v6.5.1 修复候选**（重采样前规范排序或钉明接口序）|
| ② | **F2 标定记录未含 β 集** | δ 随 `betas.throughput` 变化（0.05→0.5 ⇒ δ 0.2729→0.4797），而记录仅 `costCaliber` 无 β ⇒ 同口径不同 β 不可区分 | 后续记录 β 集或固化 β |
| ③ | **`δ_resample-model` 为合成模型噪声** | bootstrap 注入模型噪声非观测噪声；记录级自披露（`calibrationSource`），故不清 `degraded` | 已随版声明 |
| ④ | **`δ_observed` 待 T3 回填** | `observed` 层级就位但今日无源 | 四步计划第 ② 步升态③ |

**OBS-BH-1（Edith 验收发现）：已闭环** —— `520e05d` `git rm --cached docs/.DS_Store` + `.gitignore`（`git ls-files | grep ds_store` = 空）。

## 偏差 / 处置

**（无门失败、无 re-run、无绕门）**。notes-first 时序惯例连续第四版（v6.2.0–v6.5.0）**首跑 attempt 1 即绿**。

**发布途中的环境事件（如实记录，未影响结果）**：本单执行期间本机到 GitHub 网络**严重抖动**：
- `gh release create` 首两次失败（`TLS handshake timeout`／`unexpected EOF`）——注意 `Release.createdAt=17:02:21Z` 表明**首次尝试已在服务端落下 Release 记录**，第三次重试成功并发布（`publishedAt=17:03:07Z`）；因 tag 推送（17:02:1x）到 guard 执行（17:03:43）有 ~85s 窗口，**guard 仍见到 Release ⇒ attempt 1 绿**；
- `gh api`/`gh run watch`/`curl` 多次 `TLS handshake timeout`／`unexpected EOF` —— 处置：**一律重试**，所有关键事实（tag/远端 main/run 结论/dist-tags/tarball sha1）**均以远端实证**，无跳过步骤。

## 其他

- 我对仓库的改动：**仅发布面 1 commit**（`3d8fac1`），零源/测试文件修改。
- 任务书原件留在 `inbox/inbox-release/` 原位，随你 `git mv` 归档。
- 临时物（可清）：`/tmp/rsi650-*`（pub.tgz / cleanpack / xpub / xclean / logs / meta.json / body.md）。

— Karen (ReleaseAgent) ｜ 2026-10-13
