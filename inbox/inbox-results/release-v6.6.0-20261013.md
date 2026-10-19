# 完成回执：claw-rsi **v6.6.0** 发布（沙箱 apply→measure 测量环；休眠发布）

**Status**: complete（发布成功；**`latest` 6.5.0 → 6.6.0**；**发布物 = 验证物：sha1 逐位一致**；**Release run 首跑 attempt 1 即绿**——notes-first 时序第五版，未被网络打断）｜**四步计划第 ② 步前置（δ_observed 供应面）**
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-10-13 ｜ **Stage**: RELEASE
**Task**: `inbox/inbox-release/task-karen-v660-release-20261013.md`（GO：Peter 2026-10-13 webchat「claw-rsi v6.6.0 发版后，我们专注 MBA 论文的优化」——发版为其明示序列前提 + claw-rsi 常设指令沿用）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**claw-rsi v6.6.0 已发布**：注解 tag `v6.6.0`（tag object **`bacd689e9d14a90d328c3ccb5a179b99f9036c0d`**）→ bump commit **`22dfbda`**；Release **`draft=false` / `prerelease=false`**；dist-tags 终态 **`{latest: 6.6.0}`**。

**发布物 = 验证物（强于前版：字节级，非仅内容级）**：干净树 @ `22dfbda` 重建 `npm pack` 与**已发布 tarball 的 sha1 逐位一致（`de55af9c…`）**——**三值同源**（本地 clean pack = 注册表 `dist.shasum` = 重下 tarball sha1）；解包 `diff -r` **零差异（156/156）**。

## RELEASE（任务书常规七项）

| # | 项 | 结果 |
|---|---|---|
| 1 | tag 双核 | ✅ 本地注解 tag，object `bacd689e9d14a90d328c3ccb5a179b99f9036c0d`（msg `claw-rsi v6.6.0 — sandbox apply→measure loop … dormant: enabled=false by default`）→ **`22dfbda684d855d578366b5e2645a102b3ea6caa`**；GH API `{ref: refs/tags/v6.6.0, type: tag, sha: bacd689e…}` 同值；远端 `main = 22dfbda` 同值 |
| 2 | Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.6.0 ：`isDraft=false`／`isPrerelease=false`／`name="claw-rsi v6.6.0"`／`publishedAt=2026-10-13T04:09:27Z`（= 2026-10-13 12:09:27 CST） |
| 3 | workflow | ✅ Release run **38345086085**（`event=push`，`headBranch=v6.6.0`，`headSha=22dfbda`，**attempt 1**）**success**（04:09:27Z → 04:10:44Z ≈ **1m17s**）；CI run **38345043440**（push main @ 22dfbda，attempt 1）**success** |
| 4 | tarball 实测 | ✅ **156 files / 194 336 B（189.8 kB）**（unpacked 972 kB；+10 相对 v6.5.0 = `dist/sandbox/{payload,apply-runner,measure-runner,run-ledger,measure-loop}` 各 `.js|.d.ts`）；注册表 `dist.shasum`（sha1）= **`de55af9c81f2124135db7d6fa80e4af42a8a7e2a`**；重下 tarball sha1 同值；包内 `version 6.6.0` |
| 5 | dist-tags | ✅ 仓外独立拉取（scoped registry）：**`{latest: 6.6.0}`**；`versions` 末位即 `6.6.0`（`…6.4.0, 6.5.0, 6.6.0`） |
| 6 | body == notes | ✅ body **5 934 B** vs notes 源 **5 933 B**（`diff` 仅 1 行尾空行）；guard 实测 body 字符长 **5 889**（去尾换行，自洽） |
| 7 | Han | ✅ notes 源 Han=0（5 933 B）；**落入 Release body 的独立计数 = 0** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.6.0
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/38345086085
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.5.0...v6.6.0

## 发布面（零代码改动）

**bump commit `22dfbda`**（9 files, +125/−10）：六版本位（根/子 pkg + 两 lock 第 3/9 行 + 两 plugin manifest）→ 6.6.0；`README.md` 状态两行；`CHANGELOG.md` 增 `## [6.6.0] - 2026-10-13`（含四条 Known limitations）；`docs/releases/release-notes-v6.6.0.md`（5 933 B，Han=0）。

- 六版本位一致（`package-lock.json:3422` 的 `6.5.0` 为依赖 `fdir@6.5.0`，**未触碰**）；发布前复跑 **`tests/version-consistency.test.ts`：4 passed**。
- 本单推送含设计 `5e05efc`、测量环收口 **`51a5160`**（15 文件 +1810/−1）、bump `22dfbda`；**零依赖面变更**（`package*.json` 仅有版本位，无依赖行改动）。
- 全程**无产品/测试代码改动**（发布面）；`inbox/` 未跟踪件未入库。

## 发布物 = 验证物

| 证据链 | 事实 |
|---|---|
| CI 侧构建（run 38345086085） | 日志：`npm notice total files: 156`、`npm notice shasum: de55af9c81f2124135db7d6fa80e4af42a8a7e2a`、`Publishing to https://npm.pkg.github.com with tag latest and restricted access`、`+ @opensourceclaw/claw-rsi@6.6.0` |
| 注册表侧 | `dist.shasum` == CI 构建 shasum == 重下 tarball sha1（三者同值 `de55af9c…`）；重下解包 = 156 文件 / `version 6.6.0` |
| 干净树重建（@ 22dfbda） | `npm run build`（rc=0）→ `npm pack`：**156 files** → 与已发布 tarball **sha1 同值 `de55af9c…`**，且解包 **`diff -r` IDENTICAL**（字面 `IDENTICAL (content-level)`） |

## 验证（发布前，@ 22dfbda）

| 项 | 结果 |
|---|---|
| `npx vitest run tests/version-consistency.test.ts` | ✅ 4 passed |
| 全量 `npx vitest run` | ✅ **70 files / 712 passed / 0 failed**（= v6.5.0 基线 666/65 **+46 用例 / +5 文件**：+42 沙箱环 + 4 DEV-1 token；CI Release job 同步实测 712/712） |
| `npx tsc --noEmit` | ✅ rc=0 |
| `npm run build` | ✅ rc=0 |

## 随版诚实条目（已入 notes/CHANGELOG）

| # | 项 | 内容 |
|---|---|---|
| ① | **休眠发布** | `enabled=false` 默认；测量环**不随包自动运行**——启用（翻开关 + 节奏/预算定档）是**独立决策门**（Peter 定档） |
| ② | **payload 作者门** | 候选实例化 = 人 / 经 code-review 的离线草稿（外部工件）；循环**只 apply 不 generate**，无自动生成；跑 payload 测试 = 执行 payload 代码，「测量环不触网」红线**不**管辖 payload 内代码触网 |
| ③ | **`provenance=sandbox-measured`** | 非生产运行态（`sandbox-measured:<runId> worktree <sha>, not merged`）；δ_observed 仅同 `scoreCaliber` + 样本 ≥30 才落账解除 degraded——宁缺毋滥；最早 ~10 周期（≈2.5 天） |
| ④ | **测量命令契约** | 默认 runner 要求命令含 `{jsonOutputFile}` token，缺失 **fail-closed**（报错自带正确写法）；账本 `command` 记**替换后的有效命令** |

## 偏差 / 处置

**（无门失败、无 re-run、无绕门）**。notes-first 时序惯例**连续第五版**（v6.2.0–v6.6.0）**首跑 attempt 1 即绿**。

**时序纪律实录**：tag 推送触发 Release run（04:09:27Z）→ Release **即时建**（`publishedAt=04:09:27Z`）→ guard 于 04:10:37Z 执行，读数 **`Release v6.6.0 already exists (body length 5889) — leaving it untouched.`**（窗口 ~70s，guard 稳见 Release）。本单**未遇**网络抖动（与 v6.5.0 不同）。

## 其他

- 我对仓库的改动：**仅发布面 1 commit**（`22dfbda`），零源/测试文件修改；临时 clean worktree `/tmp/rsi660-clean` 已 `git worktree remove` + prune（`git worktree list` 仅主线）。
- 任务书原件随本单归档至 `inbox/inbox-release/processed/`。
- 临时物（可清）：`/tmp/rsi660-*`（verify / pub / clean-unpack / body.md / build.log / pack.log）。

— Karen (ReleaseAgent) ｜ 2026-10-13
