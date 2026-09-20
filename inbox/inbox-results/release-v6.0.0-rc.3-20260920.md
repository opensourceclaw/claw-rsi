# 完成回执：claw-rsi v6.0.0-rc.3 发布（Integration & Hardening）+ DEPLOY 冒烟

**Status**: complete（发布成功；干净树 pack 与**已发布 tarball 逐字节同 shasum**；45 面次零 throw + 入口导出清点 + 真包 smoke 10/10）｜**1 项机制偏差**（`--target` 被 GH 422 拒，见 §2）｜**1 项核验手段替换**（CI 日志端点本次不可用，改用产物级证据）｜**1 项对 A4 的反向数据点**（见 §4）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-20 ｜ **Stage**: RELEASE → DEPLOY
**Task**: `inbox/inbox-release/task-release-v600-rc3-approved.md`（Peter APPROVED 2026-09-20 06:27）
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键前置）

**v6.0.0-rc.3 已发布**：注解 tag `v6.0.0-rc.3` 锚 **bump commit `a1d4f82`**（O-2：tag version == `package.json` 6.0.0-rc.3）；Release **prerelease=true**；dist-tags 落 **`{rc: 6.0.0-rc.3, beta: 6.0.0-beta.3, latest: 5.8.1}`**，`latest`/`beta` 未被抢占。

**最硬的一条**：我从 GitHub Packages **下载已发布 tarball 并算 shasum** → `57013e036dbe7816244ea53d1743cf9f2e8b7475`，与我在干净 worktree 上 `npm pack` 的 shasum **完全相同** —— 发布物 = 验证物（逐字节），比 CI 日志更强。

**`./pi` 收口已实证**：`package.json` `exports` 只剩 `{".":"./dist/index.js"}`，实装包内 `pi_plugin/` **零文件**（tarball 136 项中 0 命中），`import "@opensourceclaw/claw-rsi/pi"` → `ERR_PACKAGE_PATH_NOT_EXPORTED`（任务书预期的「键不存在」口径）。

## RELEASE（对应任务书验证清单 1–5、7）

| # | 项 | 结果 |
|---|---|---|
| 1 | tag 双核 | ✅ 本地 `v6.0.0-rc.3` = **注解 tag**，tag object `88443a70c13bc7d4d643afdb6573b0d0f7329596` → commit **`a1d4f82`**；GH API 独立核：`{ref: refs/tags/v6.0.0-rc.3, type: tag, sha: 88443a70…}` —— 两侧同值 |
| 2 | Release / body | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-rc.3 ：`isPrerelease=**true**`／`isDraft=false`／`name="claw-rsi v6.0.0-rc.3"`／`targetCommitish="main"`／`publishedAt=2026-09-19T22:37:01Z`（= 06:37 CST）；body **4361 B** vs notes 源 **4360 B**，`diff` 仅 1 行（尾空行） |
| 3 | dist-tags | ✅ 仓外 + 只对 `@opensourceclaw` 作用域映射独立核：**`{beta: 6.0.0-beta.3, latest: 5.8.1, rc: 6.0.0-rc.3}`** |
| 4 | tarball 实测 | ✅ 本地干净树（构建后测）**136 files / 138.0 kB**（unpacked 462.0 kB、shasum `57013e03…`）；**已发布 tarball 同 shasum / 同 136 项**（见上）；内含 `exports={".":"./dist/index.js"}`、deps 家族 pin（mem `^7.8.0` / ctx `^6.10.0` / cog `^6.6.1`） |
| 5 | workflow run | ✅ run **35473837603** **success**（`event=push`，headSha = tag = `a1d4f82`，22:36:59Z → 22:38:26Z ≈ **1m27s**）；**12 步全 success**，含 publish 步与 `Require pre-created release (notes-first guard)` 步 |
| 7 | Han | ✅ notes 源 **Han=0**；**落入 Release body 的部分 Han=0**（对 `gh release view --json .body` 独立计数，非复用 notes 数） |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-rc.3
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/35473837603
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-rc.2...v6.0.0-rc.3

## 干净 worktree 验证（发布前，@ `a1d4f82`）

| 步骤 | 结果 |
|---|---|
| `npm ci` | ✅ exit 0（**493 packages**；`audited 495 packages` → **found 0 vulnerabilities**） |
| 实装家族面 | ✅ claw-mem **7.8.0**／claw-ctx **6.10.0**／claw-cog **6.6.1**／openclaw **2026.9.2**（四个全中，见 §4） |
| `npm test -- --no-coverage` ×2 | ✅ **50 files / 508 passed**（连跑两次，均 exit 0 —— 复现 notes 的「508/508 ×2」） |
| `npm run typecheck` / `npm run build` | ✅ exit 0 / exit 0 |
| `npm pack --dry-run`（构建后） | ✅ 136 files / 138.0 kB / unpacked 462.0 kB / shasum `57013e036dbe7816244ea53d1743cf9f2e8b7475`（**未构建不报数**纪律遵守） |

## DEPLOY（交付物实装冒烟）

干净目录 `/tmp/rsi-rc3-smoke` 实装 `npm i @opensourceclaw/claw-rsi@6.0.0-rc.3`（`found 0 vulnerabilities`）。

| 检查 | 结果 |
|---|---|
| 入口导出清点 | ✅ `import "@opensourceclaw/claw-rsi"` → **73 导出**（与 rc.1/rc.2 同数：`./pi` 移除**未**改变入口面） |
| `./pi` 面复核 | ✅ 子路径 `ERR_PACKAGE_PATH_NOT_EXPORTED`；exports 无该键；tarball 无 `pi_plugin/` —— 与任务书预期口径一致 |
| **45 面次零 throw**（rc.1 先例） | ✅ **15 类 choices 容器畸形 × 3 面 = 45 面次，throws = 0**（面 = `gate:candidate.choices` / `gate:current-version.choices` / `report:render`）；旁证：`validatePolicyChoices` 对 15 类畸形**全部** `ok=false`（15/15） |
| 真包 smoke（NON-CI） | ✅ **10/10 PASS**，跑在**实装包**上、对真 claw-graph 0.14.0：`graphVerify=passed`、`tokens:null` 原样保留、`scanLedgerDir entries=1` 且水位线文件不入账本、**tag 由 version 派生 = `6.0.0-rc.3`**、`importRunLedger status=imported nodes+=9`、run root attrs 逐字落位、无 `lifecycle` 键、π artifact 带 `reportHash:` ref |
| P3 性能锚（旁证） | ✅ 本次 smoke 的 `importMs=4.054`，与 notes 记录的 P3 锚 3.696 ms 同量级（设计无阈值，仅记档） |
| 依赖/红线 | ✅ 已发布包的 deps 只含家族 pin + 公开包；claw-rl 相关未动（本版无该项） |

## 偏差与上报

**(a) 机制注 `--target <sha>` 不可执行（已实测被拒）** —— 按任务书「机制注」显式传 `--target a1d4f82` 时 GH 返回 **`HTTP 422: Validation Failed … Release.target_commitish is invalid`**（tag 已存在时传 SHA 不被接受）；**同命令内自动回退**为不带 `--target` 的 `gh release create --verify-tag`（成功）。终态 `targetCommitish="main"`（与 rc.1/rc.2 相同）。→ **建议把机制注改为**「tag 已推后建 Release **不要**传 `--target`（传 SHA 会 422）」，或若确需 SHA 锚点则改为「先建 Release（gh 会自造轻量 tag）再 `git push --force` 注解 tag」——**后者我未验证是否会触发 push event，故不建议在未实测前写入纪律**。

**(b) 核验手段替换（非缺陷）** —— `gh run view --log` 对 run 35473837603 **多次返回 0 字节**（rc.2 时可取），故改用两条等价/更强的证据：① GH API job/step 级结论（publish 步与 notes-first 守卫步均 success —— 守卫失败会红，故 success 即「Release 在守卫运行时已存在」）；② **已发布 tarball shasum == 本地干净树 pack shasum**。**未取得** publish 步打印的 `with tag rc` 一行与守卫行原文，如实标注。

**(c) 任务书归档** —— `inbox/inbox-release/task-release-v600-rc3-approved.md` **留在原位**（本仓 `inbox/**` 为入库路径，移动会弄脏工作树；与你 rc.2 验收「原件不动」的处置一致），随你的一次 commit `git mv` 归档即可。
**(d) 自我更正（我的输入错，非产品缺陷）** —— 首次跑面孔矩阵得 **30/45 throw**，根因是我的合成 gate 输入漏了必填的顶层 `input.baseline`（`dist/policy/policy-gate.js:123` 直接 `Object.keys(input.baseline)`）；补上后基线本身 0 throw、45 面次 0 throw。**该方法学教训记入我的纪律**：矩阵跑出「全红」时先验基线，别急着报缺陷。（顺带留个观察：`input.baseline` 给 `undefined`（非 `null`）会抛 —— 属 D4「顶层输入不设防」的既定类别，非本版回归。）

## 对验收 FINDING（A4 claw-ctx）的反向数据点

Edith 的环境里 `claw-ctx` 因 token 无 packument 读权限而**静默跳过**安装。**本机同款步骤下我不复现**：

| 位置 | claw-ctx 实装版本 |
|---|---|
| 干净 worktree `npm ci`（`/tmp/rsi-rc3-verify`） | ✅ **6.10.0** |
| DEPLOY 实装目录（`/tmp/rsi-rc3-smoke`） | ✅ **6.10.0** |

→ 她的结论「声明面正确（spec+lock 6.10.0）、实装面依赖 token」成立，且**该 caveat 属环境面**：持有效 `PACKAGES_TOKEN` 时实装可证（CI runner 亦如此）。notes 里的措辞修正已足以让 GA 审计者理解，无需再改。

## 口径与纪律核对（以被发布 commit `a1d4f82` 为基准，本轮重测）

| 项 | 结果 |
|---|---|
| O-1（workflows CJK） | ✅ 在 `a1d4f82` 上重测：`ci.yml` **Han=0**、`release.yml` **Han=0** |
| 版本位 | ✅ `package.json` rc.2→rc.3 diff：`version` + `exports`（去 `./pi`）+ 家族 pin 升级 + devDeps（vitest 5/openclaw 2026.9.2/vite）——与 notes「无新 scope」表述一致 |
| 机制注「同命令执行」 | ✅ 已执行（tag push 与 `gh release create` 同一条命令；中间仅一次 422 回退，间隔 <1s，Release publishedAt 与 run createdAt 同秒 22:37:01Z/22:36:59Z） |
| dist-tags 三纪律 | ✅ 全部遵守（仓外跑 / 作用域映射 / 不传全局 `--registry`） |

## 未实测项（如实标注）

| 项 | 状态 | 原因 |
|---|---|---|
| publish 步的 `with tag rc` / 守卫行**原文** | **未取得** | `gh run view --log` 本次返回 0 字节（见偏差 (b)）；改以 step 结论 + tarball shasum 佐证 |
| 短路「失败重跑」路径 | 仍未实测 | 需要一次真的失败 run（沿用 rc.2 状态） |
| 顶层容器守卫（D4） | 未做 | 既定裁定；GA 前最后一遍 |

## 其他

- 验证 worktree `/tmp/rsi-rc3-verify` 已 `worktree remove --force` + `prune`（现仅剩主仓与 **Edith 的 `/tmp/edith-rsi66-wt`——未触碰**）；`/tmp/rsi-rc3-smoke`、`/tmp/rc3-published`（已发布 tarball）、`/tmp/rc3-faces.mjs`、`/tmp/rc3-smoke.log` 保留备查。
- 我对仓库的改动：**零 commit、零文件修改**（bump/notes/任务书全由你方就位），本轮仅在工作区落本回执。

— Karen (ReleaseAgent) ｜ 2026-09-20
