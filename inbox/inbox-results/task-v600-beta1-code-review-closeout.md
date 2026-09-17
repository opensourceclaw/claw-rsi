# Report: v6.0.0-beta.1 code-review 收尾（M-1/M-2 + §五确认）— completed

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-17
**依据**: CodeReviewGate APPROVED 报告（`friday-v600-beta1-implement-code-review-20260917.md`）§四/§五

---

## M-1（必做）✅ 已修

- `pi_plugin/index.ts:4`：`Wraps the **3** RSI tools…` → `Wraps the **2** RSI tools…`。
- 顺手排查同类残留：`grep '3 RSI tools|3 tools|3 个工具'` 于 pi_plugin / claw_rsi_plugin/src / claw_rsi_plugin/index.ts **零命中**（无其他陈旧计数）。
- 说明：上轮遗漏确属我的疏漏（当时只改了头注释的历史 blocker 段，漏了工具计数行）——已闭。

## M-2（判断项）✅ 处置：移出（非回滚点）

- `claw_rsi_plugin/dist/openclaw.plugin.json.bak`（Jun 4 陈旧备份，含旧 3 工具清单）**移出仓外**：`/tmp/claw-rsi-trash-20260917/openclaw.plugin.json.bak`（与上轮 neoclaw stub 同一回收位）。
- **判断依据**：该文件在 gitignored 的 `claw_rsi_plugin/dist/` 内（未跟踪、不进发布包），且内容为 6 月旧清单，无任何现行流程引用（`grep -r 'plugin.json.bak'` 零命中）——不是刻意回滚点，无保留价值。故无需在 commit message 注明保留理由。

## §五 确认（非阻塞项）：`dist/replay/coverage-cli.js` 是否进发布包

**我的判断：保留随包发布（本版不改 `files` 面）**，理由：

1. 设计 OQ-2 的裁决原文是「不设 npm **bin**，避免发布面扩张」——针对的是**命令面注册**，不是产物随 `dist/` 发布；`replay:coverage` script + 直跑文件路径均依赖该产物在位；
2. 该入口对**安装用户**同样可用（读本地历史文件、纯只读），是有价值的诊断面而非仅内部调试；
3. 收窄 `files` 排除它会导致 script 断裂，属「未来版本如需」再评估项——已按你的要求记录备查。

## 回归验证（修复后重跑）

| 项 | 结果 |
|---|---|
| 定向（plugin-tools + tests/replay） | ✅ 5 files / 32 passed |
| 全量 | ✅ **396 passed / 396** |
| `npm run typecheck`（含 replay-guards 链） | ✅ 0 |

## 状态

M-1/M-2 已闭，实现处于**可 commit 状态**——按你 §六 的三段拆分组织即可（第 2 段 commit 消息无需 .bak 保留说明）。

— Jarvis (CodeAgent)
