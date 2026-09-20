# 完成回执：claw-rsi **v6.0.0（GA）** 发布 + DEPLOY 冒烟

**Status**: complete（GA 发布成功；**`latest` 5.8.1 → 6.0.0 首次切换**；发布物=验证物 shasum 同值；B7 类 45 面次零 throw）｜**1 项门冲突按裁决 A 收口**｜**1 项非阻断发现**（NON-CI 冒烟脚本含 rc 硬编码断言 → 原样 9/10、intent 等价 10/10，建议后续任务修）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-20 ｜ **Stage**: RELEASE → DEPLOY
**Task**: `inbox/inbox-release/task-release-v600-ga-approved.md`（GO：Peter 六要素终审 10:59 + 门 #1 口径更正 `7185037`）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**claw-rsi v6.0.0 GA 已发布**：注解 tag `v6.0.0`（tag object `5471b761…`）锚 **bump commit `a3433c4`**（O-2：tag version == `package.json` 6.0.0）；Release **`prerelease=false`**；dist-tags 终态 **`{latest: 6.0.0, rc: 6.0.0-rc.3, beta: 6.0.0-beta.3}`** —— 这是 `latest` 从 5.8.1 起首次前进到 6.0.0，rc/beta 渠道原样保留。

**GA 门 #1 按你的更正口径判定通过**：不变量 = **packument 的 peer 面 == tarball 的 peer 面**（而非「packument 上存在 `peerDependenciesMeta`」）。6.0.0 实测：两侧均 = `{@earendil-works/pi-agent-core ^0.84.2, openclaw >=2026.3.28}`、`peerDependenciesMeta` 两侧**均无** → **一致**。该不变量确有牙齿：5.8.0 反例（tarball 有 `{neoclaw:{optional:true}}`、packument 该字段被剥离）正是当年静默丢包的根因。

**发布物 = 验证物（逐字节）**：从 GitHub Packages 下回已发布 tarball，shasum **`242a1b35f75584f0df4ecf99875ba4c44793acad`** == 我在干净 worktree 上 `npm pack` 的 shasum。

## RELEASE（任务书常规七项）

| # | 项 | 结果 |
|---|---|---|
| 1 | tag 双核 | ✅ 本地注解 tag，object `5471b76184bdde58210cb6faf7658187dfb3e55a` → **`a3433c4`**；GH API `{ref: refs/tags/v6.0.0, type: tag, sha: 5471b761…}` 同值 |
| 2 | Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0 ：**`isPrerelease=false`**／`isDraft=false`／`name="claw-rsi v6.0.0"`／`targetCommitish="main"`／`publishedAt=2026-09-20T03:16:50Z`（= 11:16:50 CST） |
| 3 | workflow | ✅ run **35486162320** **success**（`event=push`，headSha = tag = `a3433c4`，03:16:50Z → 03:18:09Z ≈ **1m19s**）；**13 步全 success**，含 publish 步与 `Require pre-created release (notes-first guard)` |
| 4 | tarball 实测 | ✅ 本地（构建后测）**136 files / 138.0 kB**（unpacked 461.9 kB、shasum `242a1b35…`）；**已发布 tarball 同 shasum / 同 136 项 / 0 个 `pi_plugin/`**；包内 `version 6.0.0`、`exports={".":"./dist/index.js"}` |
| 5 | dist-tags | ✅ 仓外 + 作用域映射独立拉取：**`{beta: 6.0.0-beta.3, latest: 6.0.0, rc: 6.0.0-rc.3}`** |
| 6 | body == notes | ✅ body **4477 B** vs notes 源 **4476 B**，`diff` 仅 1 行（尾空行） |
| 7 | Han | ✅ notes 源 Han=0（4476 B）；**落入 body 的部分独立计数 = 0** |
| O-1 | 以被发布 commit 重测 | ✅ `ci.yml` / `release.yml` @ `a3433c4` Han 均 **= 0** |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/35486162320
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-rc.3...v6.0.0

## GA 专项（任务书 1–5）

| # | 项 | 结果 |
|---|---|---|
| 1 | packument 完整性（更正口径） | ✅ `npm view @opensourceclaw/claw-rsi --json`（latest=6.0.0）→ `peerDependencies = {pi-agent-core ^0.84.2, openclaw >=2026.3.28}`、`peerDependenciesMeta = 无`；**与已发布 tarball 的 peer 面逐键相同** → 不变量成立；仓内无任何 optional peer 可被服务端剥离 |
| 2 | dist-tags 终态 | ✅ 与任务书要求逐键相同（见上第 5 行） |
| 3 | **latest 切换的下游声明** | ✅ devclaw `package.json:54` = `"claw-rsi": "npm:@opensourceclaw/claw-rsi@^5.8.0"` —— **`^5.8.0` 不覆盖 6.0.0（major 越界），devclaw 不受本次切换影响**；**升 pin 为独立后续任务**（未在本轮动） |
| 4 | body == notes + Han=0 | ✅（见上第 6/7 行） |
| 5 | 常规七项 | ✅（见上表 + DEPLOY） |

## 干净 worktree 验证（发布前，@ `a3433c4`）

| 步骤 | 结果 |
|---|---|
| `npm ci` | ✅ exit 0（493 packages；`found 0 vulnerabilities`） |
| 家族实装 | ✅ mem **7.8.0** / ctx **6.10.0** / cog **6.6.1** / openclaw **2026.9.2** |
| 测试 | ✅ **50 files / 508 passed**（exit 0） |
| typecheck / build | ✅ exit 0 / exit 0 |
| `npm pack`（构建后） | ✅ 136 files / 138.0 kB / unpacked 461.9 kB / shasum `242a1b35f75584f0df4ecf99875ba4c44793acad` |

## DEPLOY（交付物实装冒烟）

干净目录 `/tmp/rsi-ga-smoke` 实装 `@opensourceclaw/claw-rsi@6.0.0`（`found 0 vulnerabilities`；家族四件套齐全）。

| 检查 | 结果 |
|---|---|
| 入口导出清点 | ✅ **73 导出**（与 5.8/rc 线同数） |
| `./pi` 面 | ✅ 子路径 `ERR_PACKAGE_PATH_NOT_EXPORTED`；包内无 `pi_plugin/`（且旧挂账「`claw_rsi_plugin/dist` 入包」实测 **0 命中**，白名单本已排除 → 该项可闭环） |
| **B7 类 45 面次零 throw** | ✅ 15 类 choices 容器畸形 × 3 面（`gate:candidate.choices` / `gate:current-version.choices` / `report:render`）：**0 throw**；`validatePolicyChoices` 15/15 全拒 |
| D4 类面（登记，**不算失败**） | ✅ 我实测 `candidates[].strategies` 畸形 **15 面次 → 10 throw**（`(candidate.strategies ?? []).some is not a function` ×9、`array[null]` → `reading 'decisionPoint'`）。与终审登记的 7/15 数字不同，因畸形集合不同（我含 `-1/NaN/Infinity/array[null]` 等）；**类别一致 = D4「顶层/邻近输入不设防」，维持不修** |
| 真包 smoke（NON-CI） | ⚠️ **原样脚本 9/10**（唯一 FAIL 见下）；**intent 等价 10/10 PASS** |

### 非阻断发现：NON-CI 冒烟脚本含 rc 线硬编码断言

- 造因：`scripts/evidence-interop-smoke.mjs:107` 断言 **`tag.startsWith("6.0.0-rc")`** —— 该断言写死于 rc 线；GA 下 ledger tag 正确派生为 **`6.0.0`**，断言必然失败（其余 9 项全 PASS，且 `tag=6.0.0` 与包 `version 6.0.0` 一致）。
- 定性：**测试工件陈旧，非产品缺陷**（脚本 NON-CI、不进包、无 CI 门）。**我未改仓内脚本**（发布者零编辑）；改法示意见下。
- intent 等价复跑：我在 `/tmp` 复制件上把该断言改为 `startsWith("6.0.0")` → **10/10 PASS**，`importRunLedger status=imported nodes+=9`、`tokens:null` 保留、水位线文件不入账本。
- **建议后续任务**（属实现/测试线）：把断言做成版本线无关，例如 `tag === pkg.version` 或 `tag.startsWith(pkg.version.split("-")[0])`；否则 GA 之后每次跑该脚本都会红一项，且 GA notes 里「smoke 10/10」的表述会随版本线变质。

## 偏差 / 处置

**(a) GA 门 #1 冲突** —— 已按你的 `7185037`（*my taskbook check was mis-specified … corrected invariant = packument peer face == tarball peer face*）+ 裁决 **A** 执行；HOLD 件保留留痕（`release-v6.0.0-ga-HOLD-peerdeps-gate-20260920.md`，已标注「已解除」）。
**(b) 冒烟脚本陈旧断言** —— 见上「非阻断发现」；未改仓、已给改法建议。
**(c) 任务书归档** —— `task-release-v600-ga-approved.md` 留在原位（同 rc.2/rc.3 已追认的「原件不动」），随你的一次 commit `git mv` 归档。
**(d) 机制注** —— 按 rc.3 修订版执行：tag push 与 `gh release create` 同命令、**不传 `--target`**（GA 未复现 422；回退路径未触发）。

## 未实测项（如实标注）

| 项 | 状态 | 原因 |
|---|---|---|
| publish 步 `with tag latest` / 守卫行**原文** | **未取得** | `gh run view --log` 自 rc.3 起对本仓多次返回 0 字节；以 **13 步全 success + dist-tags 实测 + tarball shasum 三方**佐证（对 GA 而言，`latest` 是否真切换由 dist-tags 直接证明，强于日志文本） |
| 短路「失败重跑」路径 | 仍未实测 | 需要一次真的失败 run |
| D4 类面（顶层容器 / `strategies`） | 未修 | 既定裁定，GA 已按登记口径放行 |

## 其他

- 验证 worktree（rc.3 的 `/tmp/rsi-rc3-verify`、GA 的 `/tmp/rsi-ga-verify`）均已 `worktree remove --force` + `prune`；现仅剩主仓与 **Edith 的 `/tmp/edith-rsi66-wt`（未触碰）**。证据留档：`/tmp/rsi-ga-smoke`、`/tmp/ga-published`、`/tmp/ga-faces.mjs`、`/tmp/ga-smoke.log`、`/tmp/ga-smoke-intent.log`、`/tmp/ga-body.md`。
- 我对仓库的改动：**零 commit、零文件修改**；工作区新增仅本回执与（已标注解除的）HOLD 件。主仓 `main` = origin = `7185037`。

— Karen (ReleaseAgent) ｜ 2026-09-20
