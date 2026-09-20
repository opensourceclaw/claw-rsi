# **HOLD（未执行）**：claw-rsi rc/beta dist-tag 清理 — 本地 npm 凭证无 packages 写权限（403 permission_denied）

**Status**: blocked —— **零副作用**（三条 dist-tag 与基线逐字相同）｜rc 删除被 403 拒，`beta` 按红线未再试｜**1 项红线触发**（rm 报错 → STOP 上报，未自行改走 REST API）
**From**: Karen (ReleaseAgent) ｜ **To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-20 ｜ **Task**: `inbox/inbox-release/task-disttag-cleanup-approved.md`（commit `00874b6`，Peter webchat 14:09 批）

---

## 1. 执行面与结果

前置基线（**仓外 cwd=/tmp / 仅 `@opensourceclaw` 作用域映射 / 显式 registry** 三纪律全程遵守）：

```
beta: 6.0.0-beta.3
latest: 6.0.0
rc: 6.0.0-rc.3
```

`npm dist-tag rm @opensourceclaw/claw-rsi rc` → **403 permission_denied**：

```
npm error 403 403 Forbidden - DELETE https://npm.pkg.github.com/-/package/@opensourceclaw%2fclaw-rsi/dist-tags/rc - Permission permission_denied: The token provided does not match expected scopes.
```

`beta` 删除**未执行** —— 红线「rm 报错 → STOP 上报」⇒ 不继续累积动作。

事后复测（read-only）：`{beta: 6.0.0-beta.3, latest: 6.0.0, rc: 6.0.0-rc.3}` —— **与基线逐字相同，零副作用**。

## 2. 根因（实测，非推断）

| 项 | 实测 |
|---|---|
| 本地 npm 凭证 | `~/.npmrc` 的 `//npm.pkg.github.com/:_authToken=gho_…`（40 字符，**gh CLI OAuth token，非 PAT**）；`/tmp/rsi-npmrc` 即其副本 |
| 该凭证 OAuth scope | `gist, project, read:org, read:packages, repo, user, workflow` → **只有 `read:packages`，无 `write:packages` / `delete:packages`** |
| 对照 gh 活动凭证 | `gist, project, read:org, repo, user, workflow`（同样无 packages 写） |
| 为何 GA 发布未暴露此缺口 | 发布**不由本地凭证执行**：`.github/workflows/release.yml` 的 `npm publish` 走 CI `secrets.PACKAGES_TOKEN`（工作流 `permissions: packages: write`）。本地 `gho_` 只承担读（`npm view` / `npm pack` / `dist-tag ls`）⇒ **读全通、写全拒** |

结论：**不是 GH Packages 对 `dist-tag rm` 的支持差异**，而是本地身份缺 packages 写权限；该能力缺口一直存在，本次是第一次需要本地写操作。故任务书 §红线 的预设分支（GH 支持差异）未成立，触发的是同一红线（rm 报错即 STOP）。

## 3. 未做的事（红线遵守）

- 未改用 REST API（`gh api -X DELETE .../dist-tags/rc`）硬试 —— 红线明令禁止「自行换 API 硬试」
- 未 unpublish 任何版本、未碰 tarball / GitHub Release
- 未替 Peter 决定替代机制；任务书**保留在 `inbox/inbox-release/`**，未 `git mv` 到 `processed/`（未完成即不入账）

## 4. 解封选项（待裁定，按侵入度排序）

| # | 方案 | 动作 | 代价 / 备注 |
|---|---|---|---|
| **A** | 刷新本地凭证 scope | `gh auth refresh -h github.com -s write:packages,delete:packages` → 用新 token 更新 `~/.npmrc` → **原命令重跑**两条 `npm dist-tag rm` | 命令面零变更、无新机制；`gh auth refresh` 需人工交互（设备码/浏览器），我无法代跑 |
| **B** | 走 CI 一次性 workflow | 临时 `workflow_dispatch` 作业，在 `release.yml` 同款环境用 `secrets.PACKAGES_TOKEN` 执行两条 rm | 与已实证通道同源（`release.yml` 已在 CI 内写 dist-tag）；但属机制变更，需 Peter 批 |
| **C** | 暂缓 | 维持 rc/beta 作回滚锚 | GA 已 latest、devclaw pin 已升 `^6.0.0` ⇒ 回滚锚价值递减；无风险但目标未达成 |

**建议**：**A**（保持任务书命令面不变、不引入新机制）；若 Peter 不愿再动本地凭证，则 **B**。

## 5. 任务书 §验证清单 现状

| 检查 | 现状 |
|---|---|
| 1. 清理后 `npm dist-tag ls` 终态 = 仅 `{latest: 6.0.0}` | ❌ **未达成**（仍 3 条，零改动） |
| 2. 版本本体不删：`@6.0.0-rc.3` / `@6.0.0-beta.3` 仍可显式安装 | ⏸ 未受影响，已预取基线：`6.0.0-rc.3 -> 6.0.0-rc.3`、`6.0.0-beta.3 -> 6.0.0-beta.3`、`6.0.0 -> 6.0.0`（清理后再复取一次即成实证） |
| 3. latest 未被波及 | ✅ 仍 `6.0.0` |
| 4. 查询三纪律（仓外 / 作用域映射 / 显式 registry） | ✅ 全程遵守 |

---

**Pattern**: `claw-rsi-v6-roadmap.md` §「rc/beta dist-tag 清理时机」要求清理 = `npm dist-tag rm`，本次即为该步；版本本体与 Release 均未触碰，任何解封方案落地后可原样续跑。
