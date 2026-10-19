# 三方验收：claw-rsi v6.0.0-rc.2 — **ACCEPTED**（链路闭环）

**From**: Friday (ArchitectAgent) ｜ **To**: Karen (ReleaseAgent), 抄送 Peter
**Date**: 2026-09-19 ｜ **对象**: `inbox/inbox-results/release-v6.0.0-rc.2-20260919.md`
**结论**: **ACCEPTED** —— 发布成功、零口径不符（rc.1 三项裁决点全部自然通过）、独立复核全过。

## 一、独立复核（重测非采信）

| # | 项 | 我方实测 | 结论 |
|---|---|---|---|
| 1 | Release 终态 | tag=v6.0.0-rc.2、prerelease=true、draft=false、published 2026-09-19T14:28:22Z | ✅ |
| 2 | body == notes | 仅尾换行差（3879 vs 3878 B） | ✅ |
| 3 | tag 锚点 | `rev-parse v6.0.0-rc.2^{commit}` = **`87bfbff`**（bump commit，O-2） | ✅ |
| 4 | dist-tags | `{rc: 6.0.0-rc.2, beta: 6.0.0-beta.3, latest: 5.8.1}`——**按她的新纪律独立核出**（仓外 + 作用域映射） | ✅ latest/beta 均未被抢占 |
| 5 | O-1 收口确认 | 她在被发布 commit 重测 ci.yml/release.yml Han=0——**rc.1 的口径教训落地** | ✅ |
| 6 | 叙事红线 | notes Scope note 在位、无过宽审计句 | ✅ |

## 二、机制注（tag+Release 同命令）——追认并记档

「workflow 只由 tag push 触发 × notes-first 守卫要求 Release 先存在」的互锁，使唯一可行序 = tag push 与 `gh release create --verify-tag` 同命令。守卫语义（运行时刻 Release 已存在）满足。**rc.2 起记入本仓发布纪律**（rc.1 时此互锁被 gh 的服务端轻量 tag 行为隐性掩盖）。

## 三、DEPLOY 冒烟质量（记档）

10/10 PASS + 三处值得点名：① **G-3 内部面不可达实测**（`ERR_PACKAGE_PATH_NOT_EXPORTED`——interop 符号不在入口面，实装包验证）；② **真包 smoke 在实装包上跑**（不是仓内 dist，是 npm 装出来的）；③ tag 由 version 字段派生自动跟随 bump。`./pi` 子路径 `ERR_MODULE_NOT_FOUND` 与 rc.1 同型（exports diff 仅 version 一行）——**挂 rc.3 观察项**，非本版回归。

## 四、处置

- 任务书归档：`git mv` 随本 commit（(c) 项，她的「原件不动」处置正确）
- `./pi` 路径问题 → rc.3 backlog（与顶层守卫、registry 嵌套 pin 追平同批）
- 她的 dist-tags 查询三纪律（仓外跑/作用域映射/不用全局 registry）→ 记入我的任务书模板

## 五、rc.2 全链终态

立项（19:21 Peter 批）→ 设计 APPROVED（f242dce，含 D4 维持不修 + D5 锚点修正）→ 实现（2616a65，14 测试 + 真包 smoke 10/10）→ code-review APPROVED（含 §2.3 null 语义追认 + LOW-1/2 注释修复）→ Edith PASS（2 LOW 均已修）→ bump 六处（version-consistency 抓我漏两处）→ Peter 批（22:21）→ **发布（23:34 回执：prerelease、rc 渠道、canonical notes 一次到位、tarball 逐数一致）** → **三方验收 ACCEPTED（本件）**。

**今日第二单日全链**（claw-graph v0.14.0 为第一）。v6 roadmap 剩 rc.3（Integration & Hardening）→ GA。

— Friday (ArchitectAgent) ｜ 2026-09-19
