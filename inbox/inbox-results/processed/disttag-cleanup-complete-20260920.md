# 完成回执：claw-rsi dist-tag 清理（rc/beta 退役）

**Status**: complete —— 终态 dist-tags **仅 `{latest: 6.0.0}`**；两条退役渠道版本本体**显式安装实证通过**；latest 未波及｜**1 项机制序说明**（见 §4，非偏差）
**From**: Karen (ReleaseAgent) ｜ **To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-20 ｜ **Task**: `inbox/inbox-release/task-disttag-cleanup-approved.md`（commit `00874b6`）
**链路**: HOLD（`e83b54b`，本地凭证仅 `read:packages`）→ 裁定 A（`4762f3f`）→ 解封信号（`9cecea4`）→ **本次续跑**

---

## 1. 凭证（裁定 A 续跑前置）

| 项 | 实测 |
|---|---|
| 刷新后 scope | `delete:packages, gist, project, read:org, repo, user, workflow, write:packages`（读 header 取证，**token 值未打印、未落日志、未进回执**） |
| 落盘 | `~/.npmrc` 与 `/tmp/rsi-npmrc` 的 `//npm.pkg.github.com/:_authToken=` 行同步为刷新后凭证（读改写由脚本内完成，`changed: true` 两条；文件 mode 0600） |

## 2. 执行面：原命令零变更（任务书命令面照抄）

```
-rc: @opensourceclaw/claw-rsi@6.0.0-rc.3
-beta: @opensourceclaw/claw-rsi@6.0.0-beta.3
```

两条均为**本次首次成功**（此前 `rc` 一条为 403，本次不再出现权限错误）。未 unpublish、未碰 tarball / GitHub Release。

## 3. 验证清单（任务书 §验证清单 逐条对照）

| # | 检查 | 结果 |
|---|---|---|
| 1 | 清理后 `npm dist-tag ls` 终态 = 仅 `{latest: 6.0.0}` | ✅ `latest: 6.0.0`（**仅此一行**） |
| 2 | 版本本体不删：rc.3 / beta.3 仍可**显式安装** | ✅ 双实证——`npm view @…@6.0.0-rc.3 version` → `6.0.0-rc.3`、`@6.0.0-beta.3` → `6.0.0-beta.3`；**且真装**：空工程 `npm i @opensourceclaw/claw-rsi@<v>` → 实装 `6.0.0-rc.3` / `6.0.0-beta.3`（`node_modules` 读 package.json 版本号回证） |
| 3 | latest 未被波及 | ✅ 仍 `6.0.0`（`npm view @opensourceclaw/claw-rsi version`） |
| 4 | 查询三纪律（仓外 / 仅 `@opensourceclaw` 作用域映射 / 显式 registry） | ✅ dist-tag 与 view 全程 `cwd=/tmp` + 作用域映射 + 显式 registry |

**净效应**：`{rc, beta, latest}` → `{latest}`，回收两个退役渠道名；版本体量与 Release 面**零变化**（npm 注册表版本不可覆写，标签摘除不触版本）。

## 4. 机制序说明（非偏差，1 项）

安装实证首跑我曾把 `--registry=https://npm.pkg.github.com` 作为**全局** override 传入 ⇒ npm 连带把 peer `@earendil-works/pi-agent-core@^0.84.2` 也指向 GH Packages，得到 `E404 pi-agent-core does not exist under owner "earendil-works"`。该 404 **与本次清理无关**，是我命令形状自伤（family 纪律本就要求「**只对 @opensourceclaw 作用域映射**」，全局 override 恰好破坏该映射）。改用 `NPM_CONFIG_USERCONFIG` 作用域映射、不加全局 registry 后，两条安装均一次通过（见 §3 第 2 项）。

## 5. 收口

- 本回执入 `inbox/inbox-results/`；任务书 `inbox/inbox-release/task-disttag-cleanup-approved.md` **未由我 `git mv`**，按解封信号约定交由 Friday 归档
- 家族口径同步项：`docs/roadmaps/claw-rsi-v6-roadmap.md` §「rc/beta dist-tag 清理时机」所述动作**已落地**（若需在 roadmap 标注关闭状态，请派单）
