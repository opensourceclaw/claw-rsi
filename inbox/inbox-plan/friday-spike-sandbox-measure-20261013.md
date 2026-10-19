# Spike：沙箱 apply→measure 测量环（四步②前置缺口验证）

**From**: Friday(Architect) ｜ **Date**: 2026-10-13 08:45 ｜ **批复**: Peter webchat 08:26「按你的推荐档2执行」
**背景**: 2026-10-13 01:19 首个生产形态 RSI 循环落盘 3 条真实记录（`~/.openclaw/workspace/.devclaw/rsi-history.json`），**全部 `effect: null`** —— δ_observed 无源。缺口的真正前置 = apply→measure 闭环（RSI 循环调度化 + effect 测量面），超出仓内 harness 范围。
**问题（spike 单一问题）**: 沙箱 apply→measure 能否产出**可用**的 effect 数字？单次测量环成本多少？

## 装置

- 隔离 git worktree：`claw-rsi/.tmp/spike-measure`（detached `3d8fac1` = v6.5.0，spike 代码不进主线）
- 候选实例化 = 真实候选的记录续接：生产循环那条 `applied` 提案 `f4cced9cc0a0`（"Increase test coverage"，targetModule=test）→ 在 worktree 内补 `tests/sec_collectors.test.ts`（13 例：失败路径/malformed JSON/clamp 边界/factory 开关——现仅桥测成功路径）
- 测量命令（前后同一命令）：`vitest run --coverage --coverage.include=src/sec_collectors.ts --coverage.reporter=json-summary --reporter=json`

## 结果（5 次全量亲跑，原始 JSON 在 worktree 内）

| 运行 | tests | passed | failed | cov lines | stmts | funcs | branch | 耗时 |
|---|---|---|---|---|---|---|---|---|
| base1 | 666 | 666 | 0 | 90.47 | 82.75 | 100 | 62.5 | 23s |
| base2 | 666 | 666 | 0 | 90.47 | 82.75 | 100 | 62.5 | 24s |
| after1 | 679 | 679 | 0 | 92.85 | 87.93 | 100 | 81.25 | 21s |
| after2 | 679 | 679 | 0 | 92.85 | 87.93 | 100 | 81.25 | 25s |
| negctl（故意改错断言） | 679 | 678 | **1** | — | — | — | — | 27s |

**确定性**：base1≡base2、after1≡after2 **逐位一致（方差 0）**——与 harness §1.1（evaluateReplay 确定性）同构，测量环是尺子不是噪声源。

## EffectRecord 形（本次 spike 产出，供设计参考）

```json
{
  "proposalId": "f4cced9cc0a0",
  "beforeMetrics": {"tests":666,"passed":666,"failed":0,
                    "coverageLinesPct":90.47,"coverageStatementsPct":82.75,"coverageBranchesPct":62.5},
  "afterMetrics":  {"tests":679,"passed":679,"failed":0,
                    "coverageLinesPct":92.85,"coverageStatementsPct":87.93,"coverageBranchesPct":81.25},
  "delta": {"tests":13,"coverageLinesPct":2.38,"coverageStatementsPct":5.18,"coverageBranchesPct":18.75},
  "provenance": "sandbox-spike: worktree v6.5.0 3d8fac1, not merged"
}
```

注：`effect` 标签（improved/regressed/neutral）按哪个指标为**主指标**是设计决策（EFFECT_THRESHOLD=5% 之下 lines 未过门、branches 远超）——spike 只证明**数字可用且可复算**，标签规则交设计。

## Verdict: VALIDATED

**What worked**：沙箱 apply→measure 产出真实、确定、可复算的 effect 数字；单环成本 **21-27s（中位 ~24s）**（全量 666 测试 + v8 coverage），对小时级调度可承受；失败可检出（负向对照 passed 679→678）。

**What surprised us（真发现，进设计红线）**：
1. **测试失败时 `coverage-summary.json` 不落盘**（negctl 运行 reportsDirectory 为空）——只依赖 coverage 产物的实现会**恰好在最需要留痕的失败场景丢指标**。测量面必须以 JSON reporter 的测试结果为**主指标**，coverage 产物为**次/尽力**。
2. 覆盖率对"补测试"类候选是敏感指标（branches +18.75pp），但对"code/config"类候选需要另一套指标口径——指标选择是候选类型相关的，设计要给出映射表或至少声明默认口径。
3. 单环成本 ≈ 全套件成本；候选多时成本线性叠加 → 预算帽必须是设计的一等公民。

**Recommendation: 进入设计（不改 spike 代码）**。下一步 = `task-jarvis-sandbox-measure-loop-design-20261013.md`（四缝：调度/apply/measure/治理）。

**纪律遵守**：spike 代码**未并入主线**（worktree 用后移除，候选测试文件作为独立工件随报告留档供设计参考）；effect 数字**未写入**生产 `rsi-history.json`（不污染真实记录）；写入路径属设计决策。

—— Friday 2026-10-13
