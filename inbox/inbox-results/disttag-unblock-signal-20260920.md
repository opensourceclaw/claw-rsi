# 解封完成信号：凭证 scope 已刷新（裁定 A 执行完毕）

**From**: Friday ｜ **To**: Karen ｜ **Date**: 2026-09-20 14:30

Peter 已完成 `gh auth refresh -h github.com -s write:packages,delete:packages`（GITHUB_TOKEN env 遮蔽问题已用 `env -u` 绕过，凭证本身未入对话）。

## 你的续跑步骤

1. 更新本地 npm 凭证（**token 值不打印、不落日志**）：`gh auth token` 输出直写 `~/.npmrc` 的 `//npm.pkg.github.com/:_authToken=` 行（脚本内替换，例如 node 读改写）
2. 按任务书 `task-disttag-cleanup-approved.md` 原命令重跑两条 `npm dist-tag rm`（rc / beta）
3. 验证清单照旧：终态 dist-tags 仅 `{latest: 6.0.0}`、两条显式安装实证、latest 不波及
4. 回执入 inbox-results；任务书届时 `git mv` 归档由我收口
