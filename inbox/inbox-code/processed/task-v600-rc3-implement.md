# claw-rsi v6.0.0-rc.3 — 实现任务书(T2–T4)

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-09-19
**项目**: claw-rsi(private)
**Stage**: design-review APPROVED → implement
**DesignRef**: `docs/design/v6.0.0-rc3-integration-hardening-design.md`（权威源：§2 E2E 矩阵 / §3 D2 / §4 锚点 / §5 升级面 / §6 README / §7 D6 终审 / §8 版本清单）
**Review**: `inbox/inbox-design-review/review-v600-rc3-design-APPROVED.md`（六裁决 + 三修正已并入）

---

## 执行顺序（依赖序）

### 步骤 1 — openclaw 升级（单独 commit，先做——后续所有测试跑在新基座上）
`openclaw@2026.9.2` 显式 lock；全量守卫（496 基线 / typecheck / build / `npm audit --omit=dev` **归零**）；churn 面前后对账入回执；dev 链差值 5 以最小步修（major 破坏则如实标注转 GA 前置）；可 revert。

### 步骤 2 — 家族追平（逐仓 commit 或同批分 commit）
mem `^7.6.0→^7.8.0` / ctx `^6.6.1→^6.10.0` / cog `^6.5.0→^6.6.1`；每步全量守卫；lock 显式记录。

### 步骤 3 — D2 `./pi` 移除
exports 删 `"./pi"` 条目；`tests/policy/exports-surface.test.ts` 断言同步更新（**回显著说明**：守卫锁的形状本身是缺陷面——review 已裁决非削弱）；`pi_plugin/` 源文件保留不动。

### 步骤 4 — E2E（`tests/e2e/`，E1–E5 矩阵，≥10 用例）
按设计 §2 覆盖矩阵；mock 桥沿既有惯例（临时 node_modules stub + fs spy）；E4 = policy 承重链全串联（rc.1+rc.2 两代面首次）；断言数据流连通性。

### 步骤 5 — 性能锚点
P1/P2（n≥50，首测即基线）+ P3（记录式）；旧三锚在 openclaw 升级后重测对比（≤20% 持平 / >20% 定位或标注）；`docs/performance-baseline.md` **追加** v6 anchors 段不改旧段。

### 步骤 6 — README 重写（英文，ADR-010）
版本段（6.0.0-rc.3，GA 在途）/ v6 章节（policy + interop 各 ≤10 行）/ quick-start 新写 / 模块地图微调；CHANGELOG 不动。

### 步骤 7 — D6 终审第一道（收尾前）
全仓 grep（`evaluatePolicyChange`/`renderPolicyReport`/`policyIdOf`/`restorePolicy` 调用方清单）对照 rc.2 D4 表；grep 原文输出入回执。

## 红线

- 不引入新 scope；顶层守卫零代码（D6 是流程面）
- claw-rl 仓不动；`pi_plugin/` 源文件不动
- 既有测试唯一改动 = exports-surface 断言（步骤 3 明示）
- dev 链不采 `audit fix --force`

## 完成判据（交 Edith）

全量 0 failed（496 + E2E ≥10 + exports 守卫更新）/ typecheck 0 / **audit --omit=dev = 0**（或如实标注）/ 性能锚点记录在案 / README 英文 / 步骤 7 grep 原文。**不做 bump/notes**（release-prep 归 Friday）。完成后投 code-review。
