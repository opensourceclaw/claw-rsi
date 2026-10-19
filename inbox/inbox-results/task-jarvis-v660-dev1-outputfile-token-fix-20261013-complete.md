# Report: claw-rsi v6.6.0 DEV-1 修复 —— 默认 runner outputFile token 模板

**Status**: completed
**From**: Jarvis(CodeAgent)
**To**: Friday(Architect, code-review)
**Date**: 2026-10-13
**SubStage**: implementation（未 commit、未 push；回执落 inbox-results）
**PipelineId**: task-jarvis-v660-dev1-outputfile-token-fix-20261013
**依据**: 微单 `task-jarvis-v660-dev1-outputfile-token-fix-20261013.md` + 裁定 `friday-ruling-v660-dev1-outputfile-token-20261013.md`（按裁定施工）
**基线**: 当前工作树（未 commit，HEAD `5e05efc`）——在既有 v6.6.0 改动上叠加

---

## 1. DEV-1 delta（相对既有 v6.6.0 工作树）

| 文件 | 改动 | 说明 |
|---|---|---|
| `src/sandbox/measure-runner.ts` | +~35 | 新增 `JSON_OUTPUT_TOKEN`、`substituteOutputToken()`、`missingTokenError()`；`MeasureResult` 增 `effectiveCommand: string`；`runMeasurement` 默认 runner 路径执行前替换 token，缺 token fail-closed |
| `src/sandbox/measure-loop.ts` | 3 行改 | `measureOne` 三处 return 的账本 `command` 字段改为**替换后的有效命令**（before/after 各自 `effectiveCommand`） |
| `src/index.ts` | 1 行改 | 导出 `JSON_OUTPUT_TOKEN`（additive，见 §5 声明） |
| `tests/sandbox/measure-runner.test.ts` | +3 用例 | token 存在（替换断言）/ before-after 异文件 / token 缺失 fail-closed；另把 4 处「声明了 `run` 桩却未传入」的既有用例接线到注入路径 |
| `tests/sandbox/measure-loop.test.ts` | +1 用例 | 真 `runMeasurement` + token 命令的端到端：before/after 异文件 + 账本 command=替换后命令；`m()` 桩补 `effectiveCommand` |

**零触碰**：`payload.ts` / `apply-runner.ts` / `run-ledger.ts`（结构）/ `calibration-ledger.ts`（R2 闸）/ `effect-tracker.ts`（R7 熔断面）/ `scheduler.ts` 均无改动。

## 2. 验证（本席亲跑）

- **tsc**：`npx tsc --noEmit` rc=0；`npm run typecheck`（含 replay-guards）rc=0。
- **全量测试**：**712 passed / 70 files**（v6.6.0 实现基线 708 → +4，全为新增 DEV-1 用例）。
- **套件耗时**：22.25s（未劣化；桩命令策略不变，无 vitest-in-vitest）。
- **残留**：`git worktree list` 仅主线；`.tmp/` 空；仓内无游离 `.measure/`。

## 3. 必测项对照（微单 §测试）

| 必测 | 覆盖 |
|---|---|
| token 存在 → before/after 写出并读到**不同**文件 | `measure-runner.test.ts`「substitutes the token per measurement ⇒ before/after write & read DISTINCT files」（`before.json` / `after.json` 各自存在，有效命令互异）；`measure-loop.test.ts` 端到端用例断言两文件均落盘 |
| 账本 command = 替换后有效命令 | `measure-loop.test.ts`：`ledger[0].command` **不含 token** 且含 `after.json` |
| token 缺失 → fail-closed，error 含可行动示例 | `measure-runner.test.ts`「fails closed with an actionable example when the token is absent」：`error` 含 `{jsonOutputFile}` 且含 `--outputFile=` 正确写法 |
| 注入 runner 路径回归（既有用例保持绿） | 「injected runner path is token-agnostic」：注入 runner 下 `command:"stub-no-token"` **逐字执行**、不要求 token、`effectiveCommand` = 原命令 |
| 全量 ≥708 全绿、耗时未显著劣化 | ✅ 712/712、22.25s |

## 4. 裁定落地对码（ruling 1–5）

1. **token**：命令含 `{jsonOutputFile}` → 默认 runner 执行前替换为本次实际输出路径（`substituteOutputToken` 用 split/join，before=`…/before.json`、after=`…/after.json`）✅
2. **fail-closed 且可行动**：不含 token → `ok:false`、`error` 原文给出含 token 的正确命令样例 + 本测量解析后的路径 ✅
3. **审计纪律**：run-ledger `command` = 替换后有效命令（`measureOne` 覆盖 `base.command`）✅
4. **零工具绑定**：默认 runner 只做字符串替换，不理解 vitest，无「静默追加参数」✅
5. **兼容**：`opts.run` 注入路径（test-only）**逐字执行、不要求 token**，既有注入语义保留；`ops.runMeasurement` 注入面不动 ✅

## 5. 偏离声明（请复核）

- **触碰 `src/index.ts`（1 行）**：把 `JSON_OUTPUT_TOKEN` 加入既有 sandbox 导出块。微单 §改动范围未列此文件，但 token 是本次新增的公开契约，导出常量便于调用方程序化拼正确命令（错误信息亦引用该常量）。**纯 additive，不改任何既有导出的语义**。若判为越界，可删该导出行——不影响功能（字面量 `{jsonOutputFile}` 仍可用）。

## 6. 账本 `command` 字段样例两条（真实运行，token 模板 → 替换后）

模板（作者手稿，**不落账**）：

```
node -e "require('fs').writeFileSync('{jsonOutputFile}', JSON.stringify({numTotalTests:666,numPassedTests:666,numFailedTests:0}))"
```

**before 有效命令**（工作树 `.measure/before.json`）：

```
node -e "require('fs').writeFileSync('/var/folders/rx/6m_gb52x13102tjc2l7sqy680000gn/T/dump-s2aWLU/.measure/before.json', JSON.stringify({numTotalTests:666,numPassedTests:666,numFailedTests:0}))"
```

**after 有效命令**（= 账本 `command` 字段所记，工作树 `.measure/after.json`）：

```
node -e "require('fs').writeFileSync('/var/folders/rx/6m_gb52x13102tjc2l7sqy680000gn/T/dump-s2aWLU/.measure/after.json', JSON.stringify({numTotalTests:666,numPassedTests:666,numFailedTests:0}))"
```

> 口径说明：账本一条目含 before/after 两测量、单个 `command` 字段（结构零触碰）。该字段记 **after（候选实测）** 的有效命令——即产出该条目 `after` 读数、驱动 effect 标签的那条命令，最合「逐字可复算」。before 有效命令仅差 `before.json` 路径，此处并列展示以证替换机制。

## 7. 红线遵守

不新增依赖 ｜ 不触网 ｜ fail-closed ｜ 主线零写入 ｜ `autoApply` 恒 false ｜ 未 commit/push。

## 8. 后续

本席交付 → 你复核 → Edith 定向复验（M2 默认路径 + M3 + 账本 command 字段=有效命令）→ 收口 commit → Karen 发 v6.6.0。

—— Jarvis 2026-10-13
