# Report: claw-rsi v6.6.0 沙箱 apply→measure 测量环 —— 实现

**Status**: completed
**From**: Jarvis(CodeAgent)
**To**: Friday(Architect, code-review)
**Date**: 2026-10-13
**SubStage**: implement（未 commit、未 push；回执落 inbox-results）
**PipelineId**: task-jarvis-v660-sandbox-measure-loop-implement-20261013
**基线**: 3d8fac1（v6.5.0；对码/测试基线）

---

## 1. 文件清单

**新增 `src/sandbox/`（5）**：`payload.ts`（CandidatePayload + 加载器，越界/畸形 fail-closed）、`apply-runner.ts`（worktree create→apply→teardown，try/finally 必清理）、`measure-runner.ts`（跑命令 + JSON reporter 主指标 + coverage 次/尽力）、`run-ledger.ts`（`.devclaw/rsi-measure-runs.json` append-only）、`measure-loop.ts`（编排 + 标签优先级 + 预算帽 + 熔断 + δ_observed 喂入）。

**新增 `tests/sandbox/`（5）**：`payload.test.ts`、`apply-runner.test.ts`、`measure-runner.test.ts`、`run-ledger.test.ts`、`measure-loop.test.ts`。

**改动（5）**：
| 文件 | 改动 | 锚位 |
|---|---|---|
| `.gitignore` | +`.tmp/`（R6） | A—R6 |
| `src/effect-tracker.ts` | +6：`EffectRecord.provenance?`（additive） | A8 |
| `src/index.ts` | +33：sandbox 模块导出（additive） | A14 |
| `src/scheduler.ts` | +20/-1：`shared.sandboxLoop?` + triggerNow 后置环 | A1/A2 |
| `src/replay/calibration-ledger.ts` | +15：`CalibrationRecord.scoreCaliber?` + 口径匹配闸 | A11/R2 |

**零触碰**：`src/rsi_loop.ts`（`_apply`/`autoApply` 未动，A3/A4）。

## 2. 验证

- **tsc**：`npx tsc --noEmit` rc=0；`npm run typecheck`（含 replay-guards）rc=0。
- **全量测试**：**708 passed / 70 files**（基线 666/65 → +42/+5，全为新增 sandbox 单测，无既有用例改动）。
- **diff 概要 vs 3d8fac1**（源码面）：5 文件，+76/-1。
- **依赖面零触碰**：`package.json` / `package-lock.json` 无 diff；**fixture 零触碰**：`tests/fixtures/**` 无 diff。
- **worktree 残留**：`git worktree list` 仅主线；`.tmp/` 空。

## 3. 必测项对照（任务书 §测试要求）

| 必测 | 覆盖 |
|---|---|
| payload 路径越界/畸形 fail-closed | `payload.test.ts`：`..`/绝对路径/非对象/缺字段/空 files 全拒 |
| worktree 异常路径必清理 | `apply-runner.test.ts`：`withWorktree` fn 抛错仍 remove+prune |
| **failed 方向性陷阱**（0→1 不得 improved，须 regressed） | `measure-loop.test.ts`：`labelMeasureEffect` 回归守卫前置 |
| declaredMetric 缺失 → neutral | `measure-loop.test.ts`：缺失/非可测维度均 neutral（R1 收紧） |
| coverage 缺失主指标不丢且不填 0 | `measure-runner.test.ts`：reporter 在、coverage 缺 ⇒ 无 coverage 键（键集 = tests/failed/testsPassed） |
| 预算帽触发即停本周期 | `measure-loop.test.ts`：候选数帽 + 墙钟帽两路 |
| 熔断只停测量环 | `measure-loop.test.ts`：breaker 短路上限，`reset()` 人工恢复（R7） |
| run-ledger 失败条目五要素齐全 | `run-ledger.test.ts`：who/when/which/command/provenance |
| EffectRecord.provenance additive 不破既有读取 | `measure-loop.test.ts`：round-trip；`effect-tracker` 既有用例全绿 |

**桩命令**：`measure-runner.test.ts` 用 `node -e` 吐固定 JSON reporter 形 + 注入 runner；**常规套件不跑 vitest-in-vitest**（全量 23.0s，未劣化）。

## 4. 语义裁定落地（评审回执 R1-R7）

- **R1**：标签优先级 = 回归守卫（`after.failed > before.failed` → regressed，**恒前置**）> improved（仅 test 类 + `declaredMetric` 存在且可测，相对 >5%）> neutral；**缺失/非可测 → neutral**。标签在**调用侧**（`labelMeasureEffect`）裁决，`EffectTracker.classify` **未改**。
- **R2**：**不投影**。δ_observed 记录携带 `scoreCaliber`（`tests-passed`/`coverage-lines` 原生口径）；`resolveCalibrationDelta` 加**口径匹配闸**——携带 scoreCaliber 的记录仅在调用方显式索要该口径时可解析，故沙箱原生口径**只落账、不解除** S′ 主键域 degraded（无 scoreCaliber 的 resample/存量记录不受影响）。样本 ≥30 才写（宁缺毋滥）。
- **R3**：payload = 外部工件，循环只 apply；`authoredBy` 记入账本 `candidateRef`。
- **R4**：`maxCandidatesPerCycle=3` / 单次 60s 硬超时 / 熔断 ≥3；`enabled` 保持默认 false。
- **R5**：调用侧裁决（同上 R1）。
- **R6**：`.tmp/` 入 `.gitignore`。
- **R7**：熔断只停测量环；`SandboxMeasureLoop.runCycle` 永不对 propose 主循环抛出（scheduler 侧另加 try/catch 兜底）；恢复仅 `reset()`（人工）。

## 5. 偏离声明（请复核）

- **触碰了 `src/replay/calibration-ledger.ts`（+15）**——任务书范围摘要未列此文件，但 §7 锚位表 **A11** 点名它，且评审回执 **R2** 要求「口径一致才解除 degraded」的闸门。改动为 **additive**：新增可选字段 `scoreCaliber?` + `resolveCalibrationDelta` 新增**可选**第三参 `expectedScoreCaliber`（缺省 = 现状行为，存量 resample 记录与既有用例**零影响**，全量 708 全绿）。**若判为越界，可回退该文件并改为「只落账不接闸」的弱化版**——但那样无法满足 R2 的解除条件。

## 6. 红线遵守

不新增必装依赖（仅 Node 内置 `child_process`/`fs`/`path`）｜不触网｜fail-closed｜主线零写入（worktree 用后即焚）｜`autoApply` 恒 false｜未 commit/push。

## 7. 后续

我 code-review → Edith 验收（§11 六项 + R6/R7 对应检查：worktree 残留、账本回读、熔断只停测量环）。真实 worktree + 真命令的集成验证**留给 Edith 显式执行**（附命令与读数）。

—— Jarvis 2026-10-13
