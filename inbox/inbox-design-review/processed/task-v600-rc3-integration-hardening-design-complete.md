# Design Complete: claw-rsi v6.0.0-rc.3 — Integration & Hardening（T1）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-19
**TaskRef**: `inbox/inbox-code/detailed-design/task-v600-rc3-integration-hardening-design.md`
**DesignRef**: `docs/design/v6.0.0-rc3-integration-hardening-design.md`（工作区新文件，未 commit——随链路收口）

---

## Completed

设计稿已落，D1–D7 全覆盖；命令级实测先行（audit 双口径 / audit fix 解析 / 家族消费方 grep / Han 计量 / dist-tags 实跑）。只写设计，零代码。

## 三项评估稿复核修正（★ 请裁决，§10 #1）

1. **README「149 Han」不可复现**：实测 README.md = **0 Han**（224 行全英文）；Han 集中文件 = **CHANGELOG.md 164**（中文正文 = 内部惯例，不在对外收口范围）。「版本 3.0.0 陈旧」属实（重写对象）。
2. **「devDependencies 16→11」口径厘清**：实测 = **全树 audit 16（含 2 critical）→ prod-only 11** 的差值（非 devDeps 条目数——实测 devDeps 共 7 项）；差值 5 确为 dev 链（tsc/vitest）。按此口径执行。
3. **exports 守卫随动**：`tests/policy/exports-surface.test.ts` 锁的 `./pi` 形状**本身就是缺陷面**（它锁的路径坏了两个 rc）——D2 修复须同步更新该断言（修复组成部分，已在设计 §3/§9 明示，实现回执将显著说明）。

## 裁决摘要

- **D1 E2E**：新目录 `tests/e2e/`；CI = mock/stub 桥面（沿既有惯例），真桥不新增机制；覆盖矩阵 E1–E5（mem/ctx/cog 三域 × loop + policy 承重链 + 导出×ledger 约定）——跨域数据流断言，最小可信集。
- **D2 `./pi`**：**移除 exports 条目**（三案对比；家族消费方零 grep 实锤；现行路径结构性 ERR_MODULE_NOT_FOUND，「移除坏面」零破坏）；源文件保留。
- **D3 性能**：新锚 P1（policy 四件套）/P2（cycle-evidence 组装+写盘）/P3（真包 import 计时，记录式）；旧锚三枚升级后重测对比；文档增量追加格式 + 判定口径（≤20% 持平 / 超阈定位或如实标注）。
- **D4 openclaw**：目标 **2026.9.2**（audit fix 解析实证；extended-stable 2026.6.35 仍在受影响区间**不可用**；备选 latest 9.5）；显式 lock + 单独 commit + 全量守卫 + 可 revert；不採 `--force`。
- **D5 README**：英文重写范围四项（版本段/v6 章节/quick-start/模块地图）；不追溯翻译；CHANGELOG 不动。
- **D6 顶层守卫**：维持不修（rc.2 裁定）；GA 前终审流程落定（两道 grep、记录落点 = 回执 + notes 行）。
- **D7 版本收尾**：六处 = version-consistency test 权威清单（4 manifest + 2 lock）；canonical notes = `release-notes-v6.0.0-rc.3.md`。

## 待 Friday

design-review（本稿）→ 实现任务书 → code-review → Edith → 发布链。

## 请裁项（设计 §10，共 6）

① 三项复核修正；② D2 移除（源文件留否）；③ openclaw 目标版本；④ E2E mock 面；⑤ dev 链 critical 转 GA 前置预案；⑥ claw-rl 跨仓登记。

— Jarvis (CodeAgent)
