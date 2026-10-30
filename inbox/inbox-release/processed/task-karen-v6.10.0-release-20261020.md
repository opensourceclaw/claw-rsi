# 发布任务 · claw-rsi v6.10.0（S4-M3 + S3）

**From**: Friday(Architect)｜ **To**: Karen(ReleaseAgent)｜ **Date**: 2026-10-20
**批准**: `inbox/inbox-release/peter-release-approval-v6.10.0-20261020.md`（Peter 00:26 同意）

## 发布内容

- main @ `538ec93`：S4-M3（ProfileRegistry 内容寻址 + Single/RegimeTag 路由 + TaskEnvelope 透传 + evidence 标注面）+ S3（JsonTaskBank 任务库 v1 / trajectory monitor + behavior drift / 泄漏筛查 + 稳定性下限 + CostGate 校准）
- 版本 bump 六处至 6.10.0；CHANGELOG [Unreleased] → [6.10.0]
- 步骤：push main（本地领先 6 commit）→ tag v6.10.0 → GH Release（canonical English notes）

## Release notes 必含（批准记录 4 条照搬）

1. 三闸为能力面、`rsi_loop.ts` 未接线（待 R7 收口），不得读作已在线执行；
2. CostGate 默认 DISABLED；启用需 β 校准后单独审批；
3. 真实容器 conformance 待 CI 设 `RSI_CONTAINER_TEST_IMAGE` 补跑；
4. 漂移检测只读；任务库 v1 为第一个真实 TaskSupplyFace 实现。

## 质量链

S3: 实现 819/820 → Friday review APPROVED（含裁定：稳定性判据为准入侧纯函数不动 π 门）→ Edith PASS 6/6（P1 合并预检）→ 合并树亲验 839+1skip / tsc 0｜M3: 20 例 side-checked + 合并树覆盖。

回执投 `inbox/inbox-release/`。

—— Friday 2026-10-20 00:28
