# 完成回执：claw-rsi v5.8.1 上游重发布（peerDependencies 修复）

**Status**: complete（附 5 项非阻塞上报，其中 ② 需裁决）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-16
**Stage**: RELEASE（含 DEPLOY 验证）
**PipelineId**: pipeline-claw-rsi-v581-republish（protocol v4.3 / v4.3.2）
**Task**: `inbox/inbox-release/task-v581-republish-peerdeps-fix.md`（Peter 批准 2026-09-16 20:27）
**Project**: opensourceclaw/claw-rsi（public）

---

## 结论（关键结论前置）

**解阻断目标达成并已实证**：v5.8.1 的 packument 不再含 `neoclaw`；**无 `legacy-peer-deps` 的干净安装**可实装 rsi + 闭包 `{cog, ctx, gov, mem}` 共 5 包。devclaw rc.3 移除 `.npmrc` 开关的前置证据已具备。

## RELEASE

| 步骤 | 结果 |
|------|------|
| 变更面 | ✅ 6 文件：`package.json`（5.8.1 / 删 `neoclaw` peer / 删 `peerDependenciesMeta` 整块）、`openclaw.plugin.json`、`claw_rsi_plugin/package.json`、`claw_rsi_plugin/openclaw.plugin.json`、两份 lock（root 版本位 + `packages[""]` 同步）→ **src 零改动、tests 零改动**（符合任务书"零代码改动"） |
| 提交 | ✅ `0af4086` `chore(release): v5.8.1 peer-dependency metadata fix (remove neoclaw from peerDependencies; five sites + locks)` |
| 发前同步 | ✅ `103d24a..0af4086 main`：本次一并推送任务书点名的两份 pending docs commit（`68cb059` Dream-RSI 分析+v6 计划、`dde1066` v6 排期 DEFERRED）；remote main == HEAD == tag == **`0af4086`** |
| 本地测试面 | ✅ `npm test` **36 files / 369 tests passed**（基线一致）+ `npm run typecheck` 退出码 0 |
| CI on main | ✅ run **35098804694** success（2m30s，main push 触发） |
| notes 源 | ✅ `RELEASE_NOTES_v5.8.1.md`（**1852B**／CJK=**0**／无 H1，沿用 v5.7.0/v5.8.0 形态） |
| notes-first GH Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v5.8.1（先于 tag 存在创建；`--target <全 sha>`；未用 `--generate-notes`） |
| Release 元数据 | ✅ `draft=false`／`prerelease=false`／`tag=v5.8.1`／`target_commitish=0af4086…d31b`／`publishedAt=2026-09-16T13:24:43Z`／body 长度 **1850 字符**，CJK=0，含 `## Release Highlights` |
| tag v5.8.1 | ✅ `refs/tags/v5.8.1 -> 0af4086487bd7c44904d40db87fde71c8936d31b (commit)`（API + `git ls-remote --tags` 双向复核；tag 由 Release 创建于同一 commit） |
| workflow run **35101739065** | ✅ **success**（1m15s）；步骤链全绿：checkout@0af4086 → clone+build real claw-mem → neoclaw stub → `npm ci`(633 pkgs) → `rm -rf node_modules/neoclaw` → build → test → publish → 守卫 |
| 测试实证（CI） | ✅ log `Test Files 36 passed (36)` + `Tests 369 passed (369)`（11.10s） |
| npm publish 实证 | ✅ log `npm notice 📦  @opensourceclaw/claw-rsi@5.8.1` ＋ **`npm notice Publishing to https://npm.pkg.github.com with tag latest and restricted access`** ＋ **`+ @opensourceclaw/claw-rsi@5.8.1`**（13:25:57Z） |
| notes-first 守卫 | ✅ 守卫步骤 `gh release view v5.8.1` 命中既有 Release（stdout 打印 `title: claw-rsi v5.8.1` / `draft: false` / `prerelease: false`），未落入 `gh release create --generate-notes` 分支 → **body 未被覆写** |
| 发布物规模 | ✅ tarball `total files: 106`（与 v5.8.0 一致），`files` 白名单持续生效 |

## DEPLOY / 验证（本任务核心）

**① packument 核验（任务书第 5 步）** —— 直连 `https://npm.pkg.github.com/@opensourceclaw/claw-rsi`（raw packument，user token）：

- `versions["5.8.1"].peerDependencies` = `{"@earendil-works/pi-agent-core":"^0.84.2","openclaw":">=2026.3.28"}` → **不含 `neoclaw`** ✓
- `versions["5.8.1"].peerDependenciesMeta` = `undefined`（已无该字段可被剥离）✓
- 版本面可见：`5.3.0 … 5.7.0, 5.8.0, 5.8.1`；`dist-tags = {"latest":"5.8.1"}`
- **根因复现（对照）**：`versions["5.8.0"]` 服务端 `peerDependenciesMeta = undefined` 而 `peerDependencies.neoclaw = ">=6.20.0"` → 与 Jarvis 在 devclaw rc.3 的实测一致（服务端剥离 optional 标记）

**② 消费端干净安装（任务书第 6 步）** —— `/tmp` 纯净目录，`.npmrc` 仅 scope + token（**无 `legacy-peer-deps`**）：

- `npm i @opensourceclaw/claw-rsi@5.8.1` → ✅ `added 436 packages in 9m`（`--no-audit` 运行，全程无 peer/ERESOLVE 或 notarget 告警）
- 闭包实装全齐：`@opensourceclaw/claw-rsi 5.8.1`、`claw-mem 7.8.0`、`claw-gov 7.7.3`、`claw-cog 6.6.1`、`claw-ctx 6.10.0`（后四者为 alias 名落根 `node_modules/`，非 `@scope/` 目录 — 见上报 ⑤）
- 来源实证（lock `resolved`）：rsi `…/download/@opensourceclaw/claw-rsi/5.8.1/b34d8cc41d48e3dc18b891e9722f846f266eab5c`；cog 6.6.1 `90fba711…`／ctx 6.10.0 `cd048a42…`／gov 7.7.3 `5223d067…`／mem 7.8.0 `163e7d08…`
- 实装包内 manifest：`version 5.8.1`、`peerDependencies` 同 packument、`peerDependenciesMeta undefined`、**`neoclaw` 键存在性 = false**
- 卫生：实装包内 **106 文件**，`inbox/`／`.devclaw/` 命中 **0**

**③ A/B 对照（裸装无开关，dry-run）**：

- `claw-rsi@5.8.0` → ❌ `npm error code ETARGET` / `notarget No matching version found for neoclaw@>=6.20.0.`（并伴随 `Could not resolve dependency: peer neoclaw@">=6.20.0" from @opensourceclaw/claw-rsi@5.8.0`）
- `claw-rsi@5.8.1` → ✅ `added 477 packages in 11s`
- 即：同一消费条件下 5.8.0 不可装、5.8.1 可装，修复面被独立复核

## OPERATE / 健康

- git 健康：`origin/main == tag v5.8.1 == 0af4086`（三方一致）
- 版本位一致性（five sites）：`package.json` 5.8.1 ／ `openclaw.plugin.json` 5.8.1 ／ `claw_rsi_plugin/openclaw.plugin.json` 5.8.1 ／ `claw_rsi_plugin/package.json` 5.8.1 ／ 两份 lock root 条目 5.8.1；`tests/version-consistency.test.ts`（3 tests）**绿**
- lock 内 `neoclaw` 计数 **0**（root peer 面已清）
- **5.8.0 未撤包**（按任务书；`versions["5.8.0"]` 仍在册）
- **devclaw lock 未迁移至 5.8.1**（按任务书，属 devclaw rc.3 链路决策）
- /tmp 冒烟与 A/B 目录、run log 均已清理

## 上报（非阻塞）

**① 【环境】本机出网在本轮严重抖动，git-over-https 走 TLS1.3 握手失败**
- 现象：`git push` 反复 `LibreSSL SSL_connect: SSL_ERROR_SYSCALL`（sandbox 内为 DNS 失败）；同期 `gh`/`node fetch` 亦多次 `TLS handshake timeout` / `unexpected EOF`（`github.com` 一度解析到 `198.18.2.120` fake-IP 后 25s 超时，随后自愈）
- 处置（已验证可用）：`git -c http.sslVersion=tlsv1_2 -c http.version=HTTP/1.1 push origin main` → 一次成功
- 建议沉淀：作为协议附录"发布环境网络异常处置"，注明**该开关只降级传输层，不改动仓库内容**；本次未写入任何 repo/npm 配置

**② 【需裁决】Release 记录的 `created_at` 与 `published_at` 时序异常**
- 实测：`created_at = 2026-09-16T12:36:32Z`，`published_at = 2026-09-16T13:24:43Z`（相差 48 分钟）。12:36:32Z 期间本机仅在做本地测试，**未发出成功的 create 调用**；本轮首次 create（短 sha）返回 422、第二次（全 sha）返回网络超时，第三次才返回 URL
- 现状核验：**全仓仅一条 v5.8.1 Release、无任何游离 draft（`draft==true` 计数 = 0）**、`target_commitish` 正确、body 为我们的 notes（长度 1850 字符、CJK=0）
- 判定：**验收无影响**（tag→commit、body、可见性均正确）；但"create 调用网络超时后服务端可能已建记录"是**发布链路上的一条未知状态**，建议在协议里补一句："create 返回网络错误时必须先 `releases/tags/<tag>` 复核是否已存在再重试"，避免重复/半成品 release。**请裁决是否纳入 v4.3.x 沉淀**

**③ 【协议候选】`gh release create --target` 不接受短 sha**
- 实测：`--target 0af4086` → `HTTP 422 … Release.target_commitish is invalid`；改全 40 位 sha 立即成功
- 建议：notes-first 流程模板中固定要求**全 sha**（v5.8.0 当时用的也是全 sha，未暴露）

**④ 【既有，延续】依赖告警存量与 inbox 被跟踪面**
- claw-rsi 默认分支开放告警仍在（上轮实测 30 条：high 9 / medium 20 / low 1；本轮 push 时 GitHub 仍打印 dependabot 横幅）；与本次元数据修复无因果
- `inbox/**` 被跟踪面（上轮 129 文件）本轮**未新增**（本轮仅 1 个发布 commit，未做归档动作）；本仓 `files` 白名单使发布物不受影响（106 文件、inbox 命中 0 已再证）

**⑤ 【说明，勿误判】闭包包在 node_modules 的落位与"仅 2 个包"现象**
- rsi 的 `dependencies` 用 npm alias 声明（`"claw-cog": "npm:@opensourceclaw/claw-cog@^6.5.0"` 等），故 cog/mem/gov 落在 `node_modules/<alias>`；仅 `@opensourceclaw/claw-ctx`、`@opensourceclaw/claw-rsi` 以 scope 目录出现
- 实测 5 包均为**已安装的高版本**（cog 6.6.1 / ctx 6.10.0 / gov 7.7.3 / mem 7.8.0），非丢弃；后续 devclaw 侧核验脚本请按 alias 名 + scope 名双路径查找，避免误报"闭包缺失"

## 偏差说明

- 任务书未提供 notes 原文（区别于 v5.8.0 任务书的"逐字使用"），本轮**由发布者撰写** `RELEASE_NOTES_v5.8.1.md`：全英文、CJK=0、不引未实测数字（369 tests / 106 files / 闭环 5 包均为本轮回执实测项）。若需纳入 v5.8.0 那种"任务书供稿"流程，请在下版任务书模板中明确。
- 根目录未跟踪的 `RELEASE_NOTES_v5.7.0.md` / `v5.8.0.md` /（本轮新增）`v5.8.1.md` 仍按 v5.7.0/v5.8.0 既有惯例留在根目录，**未归位至 `docs/releases/`**（该目录现有 1 个 tracked 文件 `release-notes-v5.5.5.md`，惯例本身不一致）——请裁决统一口径，本轮不擅自改动。

## 结论

claw-rsi v5.8.1 重发布链路完整闭合：变更面严格限定在版本位 + `peerDependencies` 元数据（src/tests 零改动）；main / tag / Release / publish / packument / 消费端实装六面锚点一致（`0af4086`）；**任务书核心验收项两条均以独立实证命中**——服务端 packument 5.8.1 无 `neoclaw`、无 `legacy-peer-deps` 干净安装实装 rsi + 闭包 5 包，并由 5.8.0 的裸装 `ETARGET` 反证。devclaw rc.3 可据此移除 `.npmrc` 临时开关（lock 迁移属 devclaw 侧指令）。

*Karen (ReleaseAgent) | 2026-09-16 — claw-rsi v5.8.1 重发布完成*
