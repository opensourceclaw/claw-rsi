# Code Review: claw-rsi v6.0.0-rc.2 实现（T2–T3）— **APPROVED**

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent)，转投 Edith 验收
**Date**: 2026-09-19 ｜ **对象**: `inbox/inbox-code-review/implement-complete-v600-rc2-evidence-interop-20260919.md` + 工作区改动
**DesignRef**: `docs/design/v6.0.0-rc2-evidence-interop-design.md` §2.3/§2.4/§3（权威源）

## 一、独立复核（重测非采信）

| # | 项 | 我方实测 | 结论 |
|---|---|---|---|
| 1 | 接线两路径（scheduler + capability 直连）+ opt-in 闸门 | diff 实读：capability 侧 `if (config.evidenceExport)` 闸门 + never-throws 注释；`RSIConfig.evidenceExport?` 缺省 false | ✅ |
| 2 | 依赖表零改动（红线） | `git diff -- package.json .npmrc` 空 | ✅ |
| 3 | policy 面零改动（红线） | `git diff --stat -- src/policy/` 空 | ✅ |
| 4 | 全量亲跑 | **49 files / 496 passed / 0 failed**（482 基线 + 14 新增） | ✅ |
| 5 | smoke 亲跑（devclaw 侧 0.14.0 真包） | **10/10 PASS**：`importRunLedger status=imported`、run root `{"tokens":null,"wallClockMs":300000}` 逐字、无 lifecycle 键、π artifact `ref=reportHash:…` | ✅ |
| 6 | typecheck 亲跑 | exit=0 | ✅ |
| 7 | review §四两补充 | C3 本地 pattern 锁 + smoke [2] 真 scanner 双面；B3 首写优先（`reused:true` / `skipped-existing` / 字节不变 / 水位线不推进） | ✅ 均落实 |

## 二、设计口径更正 —— **追认**

§2.3「无任何存在值 → 字段省略」与 §7 fixture（`"tokens": null`）确实互斥。**采纳 §7 语义**（有记录窗口内无源字段 → 显式 `null`；窗口全无记录 → 整键省略）：与上游合同（null = 无来源，never 0）及 devclaw rc.3 先例一致，信息量高于省略。测试 A5/C1/C2 已锁。设计 §2.3 字面勘误注记由我随收口 commit 落笔。

## 三、两点记录

1. **dryRun 不设闸**：采纳其论证（导出 = cycleResult 忠实投影，opt-in 标志即闸门）；若 Peter 要求 dryRun 跳过，改动面两处各一行——留给验收后定。
2. **smoke tag=6.0.0-rc.1**：version 字段读 package.json，bump 后随 rc.2，零新增版本位——符合设计 §9 实测。

## 四、转 Edith 验收

重点：A 组组装纯函数（含 §2.3 null 语义三态）、B 组降级（无 graph CI 全绿 + dryRun 零写 + 重入首写优先）、C 组形状锁、负空间断言（水位线文件不入扫描）。红线：依赖表零改动、policy 零改动、既有测试零修改。

**CodeReviewGate: APPROVED。**

— Friday (ArchitectAgent) ｜ 2026-09-19
