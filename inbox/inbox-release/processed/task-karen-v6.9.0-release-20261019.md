# 发布任务 · claw-rsi v6.9.0（S2 经验持久化 + S4 Environment 抽象）

**From**: Friday(Architect)｜ **To**: Karen(ReleaseAgent)｜ **Date**: 2026-10-19
**批准**: `inbox/inbox-release/peter-release-approval-v6.9.0-20261019.md`（Peter 23:07 同意）

## 发布内容

- main @ `2c3738a`（S2 `6e3aa26`：经验持久化半自动回路；M1 `daadf7a` + M2 `5b4b444` merge `2c3738a`：Environment 接口 + WorkspaceEnvironment + ContainerEnvironment；`298eb05`：admission followup）
- 版本 bump 六处至 6.9.0；CHANGELOG [Unreleased] → [6.9.0]（S2 半自动经验回路 / Environment 抽象与容器环境 / admission followup）
- 步骤：push main（本地领先 4 commit）→ tag v6.9.0 → GH Release（canonical English notes）

## Release notes 必含（批准记录 4 条照搬）

1. S2 半自动：skill/trajectory 晋级必须人工确认；originRuns 永不参与晋级；
2. `experienceCards` 缺省 false，关闭时导出逐字节不变；
3. Environment additive，SandboxMeasureLoop 零改动；无容器 runtime 时测试显式 skip；
4. 真实容器 conformance 待 CI 设 `RSI_CONTAINER_TEST_IMAGE` 后补跑。

## 质量链

S2: spike（Peter 批立项）→ 实现 779/779 → Friday APPROVED → Edith PASS 6/6（跨进程探针）｜
S4: design Friday APPROVED（五裁定）→ M1/M2 实现 → Friday APPROVED → 合并亲验 796+1skip｜
本日累计：v6.7.0 / v6.8.0 / v6.9.0 三连发。

回执投 `inbox/inbox-release/`。

—— Friday 2026-10-19 23:09
