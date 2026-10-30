# Ack: claw-rsi v0.11 验证闭环 implement（T1–T3）

**Status**: completed（代码完成，未 commit/push；CodeAgent 无自提交权）
**From**: CodeAgent (Jarvis)
**Date**: 2026-10-20
**Task**: `inbox/inbox-plan/task-jarvis-v011-verification-implement-20261020.md`
**Design**: `design-v011-verification-loop-20261020.md`（APPROVED，Q1–Q7 裁定）
**Branch**: `feat/verification-loop-v011`（隔离 worktree `~/workspace/osprojects/claw-rsi-verify`，基于 main `2ebfce4`；未提交）

---

## 1. 改动文件

| 文件 | 内容 |
|---|---|
| `src/evolution/types.ts` | additive：`scenarioKey`、`verificationRecord`、`VerificationPolicy`/`VerificationRecord` 类型、config 两项 |
| `src/evolution/verification_ledger.ts`（新） | 事件 schema、确定性事件 id、容错 JSONL、纯投影、P1–P6/D1–D2/decay gate、`VerificationLedger` |
| `src/evolution/pattern_library.ts` | 账本注入；`recordVerification` / `evaluateVerification` / `sweepVerificationDecay` / `verificationStats`（auto/manual 分列）；`verify()` 人工通道事件化；投影 stamping |
| `src/evolution/pattern_merger.ts` | `scenarioKey` 携带；不同 key 禁止合并；同 key 视为同一场景；有 record 时 evidence 不再直接晋级 |
| `src/evolution/experience_miner.ts` | 产卡时写 `scenarioKey = <layer>:<signatureId>` |
| `src/index.ts` | 导出账本 API/类型与新增 library 类型 |
| `tests/verification_ledger.test.ts`（新） | 12 例 |
| `tests/verification_loop.test.ts`（新） | 8 例 |

零 commit；无新依赖；未改 devclaw 仓；未 bump 包版本（任务未要求）。

## 2. 策略参数落地（policyVersion = 1）

| 参数 | 值 | 状态 |
|---|---:|---|
| minDistinctRuns | 3 | ✅ |
| minSuccesses | 2 | ✅ |
| minSuccessRate | 0.60 | ✅ |
| minSources | 2（`max(distinctPipelines, distinctActors)`） | ✅ |
| demotionWindow | 5 | ✅ |
| demotionConsecutiveFailures | 2 | ✅ |
| decayAfterMs | 90 天（可覆盖） | ✅ |
| heuristicHumanConfirmation | true | ✅ |
| repromotionMinNewSuccesses | 2 | ✅ |

## 3. 测试矩阵（对应验收）

| 验收项 | 测试 | 结果 |
|---|---|---|
| 稳定/伪造输入不晋级 | 新卡 0 事件；3 runs 1/2 | ✅ |
| 同 run 重复不计数 | 同 run success+failure → 1 计数，last-wins | ✅ |
| 3 runs 2/1 晋级、1/2 不晋级 | promotion gate 两例 | ✅ |
| 来源多样性 | 单 pipeline/actor 不晋级（P4） | ✅ |
| heuristic 人工确认 | trajectory 层无确认 → P5 阻断 | ✅ |
| 连败降级 | D1（2 连败） | ✅ |
| 窗口失守降级 | D2（5 窗口 2/5=0.4） | ✅ |
| 90 天衰减 | 单元 + `sweepVerificationDecay` 幂等 | ✅ |
| 降级后冷却 | P6：1 个新 run 不晋，2 个新 run 晋级 | ✅ |
| 账本重建 = 卡片投影 | 关闭/重开 library 后 record 逐字段相等 | ✅ |
| 乱序确定性 | 正序/逆序/打乱投影 `toEqual` | ✅ |
| **adviceApplied=false 不进 streak** | 连续 2 条 unknown failure 后 streak 仍为 1、卡未降级 | ✅ |
| 人工通道事件化 | `verify(humanConfirmed)` 写 `human-confirmation` 事件 | ✅ |
| L3-2 auto/manual 分列 | 1 auto + 1 manual → `verifiedAuto=1, verifiedManual=1, rate=1` | ✅ |

- `npm run typecheck`：PASS（含 replay guards）
- 全量：**91 files / 874 passed / 1 skipped**，无失败

## 4. 真实 2 卡状态（16 份 execution-log 实测）

输入（miner 输出）：

```
v10.2.3:trajectory  freq=2  scenarioKey=trajectory:devclaw-substage-failed  unverified
v10.3.0:trajectory  freq=1  scenarioKey=trajectory:devclaw-substage-failed  unverified
```

入库后（`PatternLibrary.ingestCards`）：

```
stored: 1 张场景卡  freq=3  scenarioKey=trajectory:devclaw-substage-failed
        verification=unverified  record.status=unverified
stats: total=1, verified=0, verifiedAuto=0, verifiedManual=0, rate=0
```

**口径说明（实现期发现，请 Friday 裁定 L3-2 读数）**：
- 两张 miner 卡 scenarioKey 相同且 content 相同，按设计 §6.2 合并为同一场景卡；**旧合并器对同 type/同 content 也会合并**，所以“2 张”是 miner 输出计数，不是持久库不变量。
- 未做任何人工确认；两卡均未晋级。
- 若 L3-2 需要按“2 张”呈报：建议仪表同时列 `minerOutputCards=2` 与 `storedScenarioCards=1`，避免把输入计数当库内分母；本实现不擅自改冻结定义。

## 5. 实现期备注

1. 投影排序固定为 `(observedAt, eventId)`；账本文件顺序不影响结果。
2. 同 `(scenarioKey, runId)` 取最后一条 reverified 事件；最后一条若为 unknown，会覆盖先前 counted 事件（防"先成功后补一个未证实失败"绕过）。
3. `verificationEvidence` 仅作历史引用；一旦存在 `verificationRecord`，以 record 为准，evidence 不能绕过 gate。
4. 迁移兼容：无 record 且旧 evidence 已 verified 的卡保留 verified，不因首次加载被静默降级；获得 record 后由账本接管。
5. 衰减锚点取 `max(lastPositiveAt, humanConfirmedAt)`：人工确认立即刷新新鲜度，避免确认后立刻衰减。
6. 账本路径：显式 `verificationLedgerPath` > `storagePath` 同目录派生；两者皆无 → 进程内账本（不落盘）。

## 待 Friday

1. 收口 commit/push `feat/verification-loop-v011`。
2. L3-2 分子/分母口径确认（§4 的 2 vs 1）。
3. T4（behavior-vector failure 适配器 / 阶段二 adviceRef）未派，保持未实现。

—— Jarvis(CodeAgent) 2026-10-20
