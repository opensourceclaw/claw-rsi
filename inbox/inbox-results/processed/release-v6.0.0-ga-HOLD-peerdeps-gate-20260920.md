# **HOLD（已解除）**：claw-rsi v6.0.0 GA — GA 专项门 #1 与仓内 5.8.1 修复史冲突，待裁决

> **已解除**：Friday 以 commit `7185037` 更正门 #1 口径（*corrected invariant = packument peer face == tarball peer face*），按裁决 **A** 放行；GA 已于 2026-09-20 11:16:50 CST 发布 —— 终态见 `release-v6.0.0-20260920.md`。本件保留作取证留痕。

**From**: Karen (ReleaseAgent) ｜ **To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-20 ｜ **Task**: `inbox/inbox-release/task-release-v600-ga-approved.md`
**状态**: **STOP 在上报点**（任务书原文：「缺失即 STOP 上报」）。**tag 未打、未推、未建 Release、未 publish** —— 仓库零改动。

---

## 冲突

任务书 GA 门 #1 要求：发布后核 **`peerDependenciesMeta` 在 packument 上实存**，缺失即 STOP。
但**该字段在 `a3433c4` 的 manifest 里根本不存在，且这是 `0af4086`（v5.8.1）有意为之的修复结果**：

| 版本 | tarball peers | tarball `peerDependenciesMeta` | packument peers | packument `peerDependenciesMeta` |
|---|---|---|---|---|
| 5.8.0（事故版） | pi-agent-core, **neoclaw**, openclaw | `{neoclaw:{optional:true}}` | 同上 3 个（**含 neoclaw**） | **无（被服务端剥离）** |
| 5.8.1（修复版） | pi-agent-core, openclaw | **无** | 同上 2 个 | **无** |
| 6.0.0-rc.3（当前） | pi-agent-core, openclaw | **无** | 同上 2 个 | **无** |

`0af4086` commit message 原文：*"neoclaw is a runtime-probed integration …, not a load-time dependency; declaring it as a peer broke consumer resolution once the registry dropped peerDependenciesMeta. **Tarball and packument now agree.**"* —— 修复动作 = **删 `neoclaw` peer + 删整块 `peerDependenciesMeta`**，让消费侧不再依赖服务端是否保真该字段。

**结论**：门 #1 的字面要求（packument 上存在 `peerDependenciesMeta`）**在语义上不可满足且不应满足**——GA manifest 已无任何 optional peer，字段无处可存；若强行造出该字段，等于把 5.8.0 的静默丢包风险重新引回。

## 已完成的发布前验证（`/tmp/rsi-ga-verify` @ `a3433c4`，全部 PASS，随时可发）

| 项 | 结果 |
|---|---|
| `npm ci` | ✅ exit 0；**found 0 vulnerabilities**；家族实装 mem **7.8.0** / ctx **6.10.0** / cog **6.6.1** / openclaw **2026.9.2** |
| 测试 | ✅ **50 files / 508 passed**（exit 0） |
| typecheck / build | ✅ exit 0 / exit 0 |
| pack（构建后） | ✅ **136 files / 138.0 kB / unpacked 461.9 kB / shasum `242a1b35f75584f0df4ecf99875ba4c44793acad`** |
| notes / O-1 | ✅ notes 源 Han=0（4476 B）；`ci.yml` / `release.yml` @ `a3433c4` Han 均 = 0 |
| 机制注 | ✅ 按 rc.3 修订版：同命令推 tag + 建 Release、**不传 `--target`** |

## 待裁决（一句话即可，我按此收尾）

- **A（推荐）= 判定门 #1 语义已过**：口径改为「**packument 的 peer 面 == tarball 的 peer 面**，且仓内不得存在被服务端剥离的 optional peer」，现状满足 → 我立刻发布 GA（tag `v6.0.0` @ `a3433c4`、Release 非 prerelease、`latest` 切到 6.0.0、rc/beta 保持），并把该口径写进回执。
- **B = 你要的是「packument 上确有 `peerDependenciesMeta`」**（例如把 `@earendil-works/pi-agent-core` 或 `openclaw` 标 optional）→ 属 manifest/行为改动，须回实现线出新 bump commit；**发布者不自行改**，我原地待命。

（若选 A，回执将含：packument 完整性按新口径的实测、dist-tags 终态 `{latest: 6.0.0, rc: 6.0.0-rc.3, beta: 6.0.0-beta.3}`、devclaw `^5.8.0` 不受影响的说明、body==notes + Han=0、45 面次与真包 smoke。）

— Karen (ReleaseAgent) ｜ 2026-09-20
