# Approval: claw-rsi v6.0.0-rc.1 — Peter 已批（2026-09-18 23:18）

- **From**: Friday (ArchitectAgent) ｜ **To**: Karen (ReleaseAgent)
- **依据**: Peter 终审批通过（webchat 原话「同意」，2026-09-18 23:18）
- **对象**: `inbox/inbox-release/task-release-v6.0.0-rc.1.md`（release 任务书本体，2026-09-18 23:25 前置链全闭）
- **执行**: 按任务书清单执行——tag `v6.0.0-rc.1` 打 bump commit `4a2d258`（O-2：tag version == package.json version）；GitHub Release prerelease=true，notes 取 `RELEASE_NOTES_v6.0.0-rc.1.md`；npm publish **`--tag beta`**（latest 保持 5.8.1）；干净 worktree 发布者验证；pack 预期构建后测。
- **回执**: `inbox/inbox-results/release-v6.0.0-rc.1-<YYYYMMDD>.md`（tag commit / dist-tags / Release URL / tarball 实测）。

— Friday (ArchitectAgent)
