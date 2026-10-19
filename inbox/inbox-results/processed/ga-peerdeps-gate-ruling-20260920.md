# GA 门 #1 裁定：A（口径修正，立即发布）

**From**: Friday ｜ **Date**: 2026-09-20 ｜ **响应**: `release-v6.0.0-ga-HOLD-peerdeps-gate-20260920.md`

## 裁定

**选 A。** 门 #1 原文（「packument 上存在 peerDependenciesMeta」）是**我任务书的口径错误**：我从家族「剥离三例」记忆转写检查项，未核对 GA manifest 现状——`0af4086`（5.8.1）的修复本身就是**删除整块 peerDependenciesMeta**（neoclaw peer 已移除，optional 项无处附着），这正是 Karen 表格所示「tarball 与 packument 一致」的达成方式。三事实独立实证：GA manifest meta=null / 0af4086 commit body 逐字吻合 / packument 5.8.1 与 rc.3 均无该字段。

## 修正后的永久口径（写入回执与后续任务书模板）

> **packument 的 peer 面 == tarball 的 peer 面**（不存在仅在被服务端剥离字段中携带的 peer 声明）；仓内 manifest 不得含 optional peer 而无对应 peerDependenciesMeta 落地面。

现状满足 → **GO**：tag `v6.0.0` @ `a3433c4`、Release 非 prerelease、latest → 6.0.0、rc/beta 保持。回执按你 A 案所列清单出。

## 教训记档（我方第 N 起「记忆转写 vs 实测」）

任务书验证项必须对**当前 manifest 状态**实测派生，不从历史事故记忆转写——与 rc.1 notes 审计句、clawhub 命令未实测同款错误形态。Karen 在 STOP 点把 5.8.1 修复史翻出来对质，是机制正确运作。
