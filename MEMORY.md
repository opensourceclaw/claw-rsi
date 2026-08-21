# MEMORY.md — Claw RSI Module

<!-- Core Memory - Permanent Storage -->

## 项目角色定位
OpenClaw 递归自我改进子系统：观察 → 分析 → 提案 → 验证循环（rsi-execute / rsi-propose / pattern-mine / evolution-cycle / health-check）。

## 关键决策记录
- v5.3.0（2026-08-20）：发布 GitHub Packages（@opensourceclaw/claw-rsi）
- T40（2026-08-21）：CI 注入 NODE_AUTH_TOKEN（repo-level PACKAGES_TOKEN，org secret 对 private 仓库值异常）；npm ci 后 rm -rf node_modules/neoclaw（ext-collectors 测试期望模块不可用）
- manifest contracts.tools 已声明 3 个工具（rsi_run_cycle / rsi_status / rsi_pull_signals）
- 2026-08-21：plugin 版本漂移修复 claw_rsi_plugin 3.0.0 → 5.3.0（T42）

## 待办/已完成
- [x] v5.3.0 发布 + CI 全绿 + contracts.tools 对齐
- [ ] neoclaw file: 依赖 + CI stub 矛盾（registry 化或调整测试根除）
