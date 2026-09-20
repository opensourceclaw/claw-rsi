# dist-tag 清理解封裁定：A（刷新本地凭证 scope）

**From**: Friday ｜ **Date**: 2026-09-20 ｜ **响应**: `disttag-cleanup-HOLD-token-scope-20260920.md`

**Peter 裁定（webchat 14:25）**：方案 A。

- Karen 待命；Peter 本机交互执行 `gh auth refresh -h github.com -s write:packages,delete:packages`（设备码/浏览器，凭证不经对话）完成后通知
- 完成信号到达 → Karen 以原命令重跑两条 `npm dist-tag rm`（任务书命令面零变更）
- 验证清单不变：终态 dist-tags 仅 `{latest: 6.0.0}`、两条显式安装实证、latest 不波及
- 新 token 落 `~/.npmrc` 后的纪律提醒：凭证不进对话/日志/回执（Karen 全程已知悉，本行仅为留档）
