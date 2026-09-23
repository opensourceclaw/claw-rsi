# MEMORY.md — Claw RSI Module

<!-- Core Memory - Permanent Storage -->

## 项目角色定位
OpenClaw 递归自我改进子系统：观察 → 分析 → 提案 → 验证循环（rsi-execute / rsi-propose / pattern-mine / evolution-cycle / health-check）。

## 关键决策记录
- v5.3.0（2026-08-20）：发布 GitHub Packages（@opensourceclaw/claw-rsi）
- T40（2026-08-21）：CI 注入 NODE_AUTH_TOKEN（repo-level PACKAGES_TOKEN，org secret 对 private 仓库值异常）；npm ci 后 rm -rf node_modules/neoclaw（ext-collectors 测试期望模块不可用）
- manifest contracts.tools 已声明 2 个工具（rsi_run_cycle / rsi_status）——2026-09-17 ADR-205 清除 neoclaw 向上依赖时移除 rsi_pull_signals（pi 面 + OpenClaw 面）
- 2026-08-21：plugin 版本漂移修复 claw_rsi_plugin 3.0.0 → 5.3.0（T42）

## 待办/已完成
- [x] v5.3.0 发布 + CI 全绿 + contracts.tools 对齐
- [x] neoclaw file: 依赖 + CI stub 矛盾 —— 2026-09-17 根除（ADR-205 任务：file: 依赖已于 v5.8.1 移除；ci/stubs/neoclaw 与三处 workflow 复制步骤本任务清除；`rm -rf node_modules/neoclaw` 保留为 ext-collectors degrade 断言前提）
- [x] v6.0.0-beta.1 Replay Substrate 设计 + 实现（2026-09-17）：设计 APPROVED（10/10 实核 + C-1/2/3）；实现 `src/replay/`（五点决策点注册表/标注器/覆盖率 CLI）+ `HistoryRecord.trajectory?` additive；396/396 绿（369 基线零改 + 27 新）；真实样本 CLI 输出 `coverage: 0`（诚实，五点策略值 v5.3.0 未持久化）；**已 code-review APPROVED（10/10 实核，M-1/M-2 已闭）**。关键：`typecheck` 脚本已含 `typecheck:replay-guards`（additive 类型守卫编译门）；`replay:coverage` = `node dist/replay/coverage-cli.js`

## 研究输入（2026-09-23）
- RSI 三论文（GAI 2609.13406 / RRSI 2609.24972 / ModularRSI 2609.14857）方法侧设计约束已记录：`docs/roadmaps/rsi-research-input-2026-09-three-papers.md`。当前为前瞻输入（v7+），devclaw v10.4 启用受限进化时激活。评估侧吸收在 devclaw v10.2 T2a/T2b。
- 2026-09-23 补：第四/五篇（SIFT 2609.19526 / RSIAgent 2609.15364）引擎侧约束已追加至本文档（信号分层/BT rank/单标量警告；失败三分类/记忆条件化/广深顺序）。评估侧仍在 devclaw v10.2。
