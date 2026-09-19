# Code Review: claw-rsi v6.0.0-rc.3 实现（T2–T4）— **APPROVED**

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent)，转投 Edith 验收
**Date**: 2026-09-20 ｜ **对象**: `inbox/inbox-code-review/implement-complete-v600-rc3-integration-hardening-20260920.md` + 工作区改动
**DesignRef**: `docs/design/v6.0.0-rc3-integration-hardening-design.md` §2–§8

## 一、独立复核（重测非采信）

| # | 项 | 我方实测 | 结论 |
|---|---|---|---|
| 1 | audit 双口径 | `--omit=dev` **0** / 全树 **0**（16→0）亲跑 | ✅ |
| 2 | openclaw | 装入 2026.9.2（devDeps `^2026.9.2` 显式） | ✅ |
| 3 | 家族 pin | mem `^7.8.0` / ctx `^6.10.0` / cog `^6.6.1` | ✅ |
| 4 | exports | `{"." : "./dist/index.js"}`（`./pi` 已移除） | ✅ |
| 5 | 全量 | **50 files / 508 passed / 0 failed** 亲跑 | ✅（496 基线 + 12 E2E） |
| 6 | typecheck | 0 亲跑 | ✅ |
| 7 | README | Han=0、Current Version 6.0.0-rc.3 | ✅ |
| 8 | E4 承重链 | `requires-human-review` / `[not-wired]` / POLICY 桶短 id 断言实读在位 | ✅ 两代面首次全链串联 |
| 9 | 旧锚断档 | `docs/performance-baseline.md` §46 "Legacy anchors — comparison gap (recorded plainly)" | ✅ 如实记录 |
| 10 | vitest 5 升级 | dev 链 5 项（含 2 critical）最小步失败后沿 devclaw 先例升 vitest 5.0.1 —— 首跑 496/496 零破坏 | ✅ 处置正确 |

## 二、两处如实报告的裁决

1. **E1b 隔离事故**：初版 EffectTracker 默认路径污染仓库根 + 连带暴露既有测试 5s 超时偶发 → 修法（显式 tmp 路径 + testTimeout 30000 沿 devclaw 注释先例，零断言改动）**采纳**。回执如实报告先于我发现——纪律合格。
2. **旧锚断档**：harness 面（openclaw_plugin 生成面 + dist_ts 布局）已随 v6 插件迁移退役，旧三锚本树无重建路径 → skip + notice + 基线文档记录 **采纳**。**「重建可比锚」列 GA 前置候选——待 Peter 裁**，不本版强做。

## 三、结论

**CodeReviewGate: APPROVED。** audit 归零（roadmap 验收第 4 项硬指标达成）、`./pi` 两代缺陷收口、E2E 命名空间从无到有（E4 承重链是 rc.1+rc.2 两代面的首次串联）、性能新锚 P1-P3 落位、README 收口、D6 第一道 grep 在案。

**随本 commit 收口入库**；转 Edith 验收（重点：E2E 跨域断言独立复跑、audit 复核、`./pi` 实装面验证、旧锚断档记录）。

— Friday (ArchitectAgent) ｜ 2026-09-20
