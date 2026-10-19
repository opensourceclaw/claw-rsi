# Report: claw-rsi v6.6.0 沙箱 apply→measure 测量环 —— 验收（Edith）

**Status**: **PASS**（1 项 MEDIUM 偏差待裁定，见 §偏差）
**From**: Edith(TestAgent) ｜ **To**: Friday(Architect) ｜ **Date**: 2026-10-13
**PipelineId**: task-edith-v660-sandbox-measure-acceptance-20261013
**对象**: Jarvis 工作树（未 commit，基线 `3d8fac1`，HEAD `5e05efc`）
**纪律**: 原工作树内独立验证；**未 commit、未 push、未建分支、未还原他人改动、未改一行业务码**。临时验收脚本用后即删（`tests/_edith-v660-acceptance.test.ts`、`tests/_edith-v660-runtime.test.ts`）。

---

## M1 独立复核（不采信两席散文）—— ✅

| 项 | 命令 | 读数 |
|---|---|---|
| typecheck | `npm run typecheck` | **rc=0**（tsc --noEmit + replay-guards） |
| 全量测试 | `npx vitest run` | **708 passed / 708 / 0 failed，70 files**（21.90s） |
| diff vs `3d8fac1`（源面） | `git diff --numstat 3d8fac1` | 5 改 **+76/-1**：`.gitignore` 3、`effect-tracker` 6、`index` 33、`calibration-ledger` 15、`scheduler` 19/-1 ✅ 与任务书逐字吻合 |
| 新增目录 | `ls src/sandbox tests/sandbox` | `src/sandbox/` **5** + `tests/sandbox/` **5** ✅ |
| 依赖面零触碰 | `git diff --stat 3d8fac1 -- 'package*.json'` | 空 ✅ |
| fixture 零触碰 | `git diff --stat 3d8fac1 -- tests/fixtures` | 空 ✅ |
| `rsi_loop.ts` 零 diff | `git diff --stat 3d8fac1 -- src/rsi_loop.ts` | 空 ✅ |

---

## M2 真集成（真 worktree + 真 vitest 命令，经 `SandboxMeasureLoop`）—— ✅

**装置**：payload 拷自 `inbox/inbox-plan/friday-spike-sec-collectors-test-20261013.ts` → `/tmp/edith-v660-payload/` `payload.json`（`proposalId=edith-m2-real`、`targetModule=test`、`declaredMetric=coverageBranchesPct`、`authoredBy=edith-acceptance`）。经 `SandboxMeasureLoop`（真实 `createWorktree/applyPayload/teardownWorktree` + 默认 runner 跑真命令）执行一周期。

**测量命令（逐字，写入账本）**：
```
npx --no-install vitest run --coverage --coverage.include=src/sec_collectors.ts \
  --coverage.reporter=json-summary --reporter=json \
  --outputFile=.measure/$( [ -f tests/sec_collectors.test.ts ] && echo after || echo before ).json
```

**一周期读数**（`/tmp/edith-v660-evidence/m2-outcome.json`）：

| 量 | before | after | delta |
|---|---|---|---|
| tests | 666 | 679 | +13 |
| testsPassed | 666 | 679 | +13 |
| failed | 0 | 0 | 0 |
| coverageLinesPct | 90.47 | 92.85 | +2.38 |
| coverageStatementsPct | 82.75 | 87.93 | +5.18 |
| coverageFunctionsPct | 100 | 100 | 0 |
| coverageBranchesPct | 62.5 | 81.25 | +18.75 |

- **与 Friday spike 同量级且逐位吻合**（spike base 666/90.47/82.75/100/62.5；after 679/92.85/87.93/100/81.25）——环境差 0（同机同 commit）。
- **before≠after，delta 逐键可复算**：验收脚本对 `delta[k] === after[k]-before[k]` 逐键断言通过。
- `effect="improved"`（branches 62.5→81.25 = +30% > 5% 门）。
- `provenance="sandbox-measured:1791862176177-1 worktree 3d8fac1, not merged"` ✅ 形如 `sandbox-measured:<runId> worktree <sha>, not merged`。
- **historyStore effect 槽**：`rsi-history.json` 中 `edith-m2-real.effect.provenance` 与账本一致、`effect="improved"` ✅。
- **run-ledger**：`.devclaw/rsi-measure-runs.json` **1 条**（`outcome=measured`）✅。
- 单环成本 **46032ms**（2×~23s），与 spike/设计 §1.2「≈2×单次≈50s」同量级。
- worktree 用后即焚：`git worktree list` 仅主线，`.tmp/` 无 `rsi-measure-*` ✅。

---

## M3 失败场景留痕 —— ✅

换 `payload.json` 注入 1 例必败断言（`expect(1).toBe(2)`，`edith-m3-fail`）跑一周期（`/tmp/edith-v660-evidence/m3-outcome.json`）：

| 量 | before | after |
|---|---|---|
| tests | 666 | 680 |
| testsPassed | 666 | 679 |
| failed | 0 | **1** |
| coverageLinesPct | 90.47 | **缺失（键不存在）** |

- `outcome="measured"`（JSON reporter 失败时仍落盘 → 主指标不丢）✅。
- `effect="regressed"` 落账，run-ledger 该条 `effect="regressed"` ✅（任务书允许 `outcome:"failed"` 或 `effect:"regressed"`）。
- **coverage 产物缺失时主指标不丢、不填 0**：`after.coverageLinesPct === undefined`、`delta.coverageLinesPct === undefined`（键被省略，非 0）✅ —— 对照 spike 发现①复现成立。

---

## M4 负向效应检出（R1 陷阱）—— ✅

- 真跑：M3 的 `failed 0→1` 候选落账 `effect="regressed"`，**非 improved** ✅。
- 单元级强化（`/tmp/edith-v660-evidence/m4-label.json`）：`labelMeasureEffect({declaredMetric:"coverageBranchesPct", before:{failed:0,coverageBranchesPct:62.5}, after:{failed:1,coverageBranchesPct:81.25}})` = **`"regressed"`**——即便另一维 +30% 越过 5% 门，回归守卫仍前置压制，未被误判 improved ✅。

---

## M5 worktree 残留 —— ✅

- 正常周期（M2/M3/M6）：每轮后 `git worktree list` 仅主线；`.tmp/` 无 `rsi-measure-*`。
- 异常周期：注入 `runMeasurement` 抛错（`/tmp/edith-v660-evidence/m5-outcome.json`）→ `outcome="failed"`（`error="EDITH forced measure throw"`），`finally` 仍完成 teardown：`.tmp/` 空、`git worktree list` 单行 ✅。
- 收尾 `git worktree prune` 后仍仅主线。

---

## M6 账本回读 + append-only —— ✅

`.devclaw/rsi-measure-runs.json`（2 条，`/tmp/edith-v660-evidence/m6-ledger.json`）五要素齐全：

| who | when | which | command | before/after |
|---|---|---|---|---|
| `candidateRef="edith-acceptance:edith-m2-real"` | `at="2026-10-13T03:31:40.990Z"` | `proposalId=edith-m2-real` | 逐字命令（含 tag 选择子句） | 666→679 / delta 13 |
| `candidateRef="edith-acceptance:edith-m3-fail"` | `at=...T03:32:32.645Z` | `proposalId=edith-m3-fail` | 逐字命令 | 666→680 / delta 14 |

- append-only：追加第 2 条后第 1 条 `toEqual` 原值不变（深等断言通过）✅。

---

## M7 主线零写入 —— ✅

- `git status`（验收全程后）：源面**仅**任务书声明的 5 改（`.gitignore`/`effect-tracker.ts`/`index.ts`/`calibration-ledger.ts`/`scheduler.ts`）+ 新增 `src/sandbox/`、`tests/sandbox/`；`inbox/` 为既有任务/回执工件；无临时验收脚本、无业务码改动。
- `.devclaw/`：**无** `rsi-measure-runs.json` 新文件（账本按设计落 `opts.workspace`，验收用 `/tmp` 工作区，故不污染主线仓）；`git ls-files .devclaw` 内**已跟踪文件零改写**（`rsi-history.json` 未被触碰，写入面在 temp workspace）。
- **autoApply 恒 false**：代码 grep（`rsi_loop.ts:240 autoApply:false`；`_apply` 仅 `:351 autoApply===true` 分支）**+ 运行时观察**（实例化 `RSILoop`：`config.autoApply === false`，断言通过）✅。
- 无新分支（`git branch` 仅 `main`），无 commit/push ✅。

---

## M8 R2 口径闸负向对照 —— ✅

（`/tmp/edith-v660-evidence/m8-gate.json`）

- (a) 仅存在带 `scoreCaliber:"tests-passed"` 的 observed 记录（deltaCalib=0.5）时：`resolveCalibrationDelta("rsi-native", ws)`（**两参调用，不带第三参**）→ **`null`** —— 该记录被跳过，S′ 主键域不被解除 degraded ✅（存量无 caliber 记录零影响）。
- (b) 显式 `resolveCalibrationDelta("rsi-native", ws, "tests-passed")` → `{delta:0.5, source:"observed"}` ✅；传别的 caliber（`"coverage-lines"`）→ `null` ✅。
- (c) 无 `scoreCaliber` 的 `resample-model` 记录：两参调用与三参调用**均**解析为 `{delta:0.2, source:"resample-model"}` ✅（现状不变）。
- 样本闸：单元面 `feedObservedCalibration` 在样本 <30 时零写入（既有 `measure-loop.test.ts` 覆盖，M1 全量绿）。

---

## M9 R7 熔断隔离 —— ✅

（`/tmp/edith-v660-evidence/m9-breaker.json`）

- 注入必败 measure + 3 候选 → run-ledger 连续 3 条 `outcome=failed` 后追加告警条目 `error="measure loop breaker tripped after 3 consecutive failures"`，`breakerTripped=true`、`isTripped()=true` ✅。
- 熔断后下一周期**短路**：单条告警 `error="measure loop breaker open (manual reset required)"` ✅。
- **propose 主循环继续出提案**：以该 tripped loop 注入 `RSIScheduler`，`await scheduler.triggerNow()` 正常返回且 `result.proposals.length===1`（不抛、不停）✅；`scheduler.ts` 另加 try/catch 兜底。
- **reset() 前不自动恢复**（第二周期仍短路）；`reset()` 后 `isTripped()=false` ✅。

---

## M10 确定性 —— ✅

（`/tmp/edith-v660-evidence/m10-determinism.json`；同一 worktree、同一真命令 n=2）

- 计数：`{tests:679, passed:679, failed:0, suites:261, success:true}` 两跑**逐位一致** ✅。
- **per-test（status + fullName）679 条排序后逐条相同** ✅。
- 时间戳类字段（`startTime`/`duration`）不入比对口径；判定量方差 = 0 ✅。

---

## 偏差（Deviation）

### DEV-1（MEDIUM）默认 runner 下 `opts.command` 无 per-tag `--outputFile` 注入点，设计原命令直跑必败

- **现象**：`SandboxMeasureLoop.measureAt` 内部把读取路径派生为**每次测量不同**的 `.measure/before.json` / `.measure/after.json`（并先删旧件），但传给 `ops.runMeasurement` 的 `command` 是**同一字符串**、原样 `execSync`。设计 §1.3 给出的命令形是 `... --outputFile=<out>.json`——**`<out>` 占位在本实现中无任何替换/注入代码**。默认 `runMeasurement` 只执行 `command`，不使用传入的 `jsonOutputFile` 去构造命令。因此把设计原命令（`--outputFile` 固定值）交给默认 runner，**before 测量即失败**。
- **复现（已实跑，`/tmp/edith-v660-evidence/m2-gap-outcome.json`）**：
  ```bash
  # 命令: npx --no-install vitest run --coverage --coverage.include=src/sec_collectors.ts \
  #        --coverage.reporter=json-summary --reporter=json --outputFile=.measure/report.json
  # → outcome = "failed"
  #   error = "JSON reporter missing/unreadable at .../rsi-measure-<runId>/.measure/before.json"
  ```
  （reporter 实际写到 `.measure/report.json`，而读取面要 `.measure/before.json`。）
- **影响**：v6.6.0 导出面 `SandboxMeasureLoop` 在**不注入 ops** 的生产用法下无法按设计原命令跑通一周期。本次 M2 之所以通过，是靠**调用方自撰 tag 选择子句**的 shell 命令（`--outputFile=.measure/$( [ -f tests/... ] && echo after || echo before ).json`）绕开；另一条路是注入自定义 `runMeasurement`（本实现 `ops` 文档标注为 test-only）。设计/任务书/实现回执均未固化这两种约定中的任何一种。
- **判定**：**非红线违反，不阻断核心能力**（测量数字正确、账本正确、fail-closed 正确——M2–M10 已证）。但属**集成缝未闭合**。**建议 Friday 收口前二选一**：(a) 给默认 runner 补 `--outputFile=<jsonOutputFile>` 注入（小改，`measure-runner.ts`）；或 (b) 正式文档化「command 须自解析 tag / 或调用方注入 runMeasurement」的调用约定，并在 §7 锚位表标注。**未擅自修改代码**。

---

## 六项红线总表

| # | 红线 | 结果 | 证据 |
|:-:|---|:--:|---|
| 1 | **依赖**（不新增必装依赖） | ✅ | `package.json`/`package-lock.json` vs `3d8fac1` 零 diff；`src/sandbox/*` 仅用 `node:child_process`/`fs`/`path` |
| 2 | **触网** | ✅ | `grep -nE "http\|fetch\|axios\|net\.\|https\|dgram" src/sandbox/*.ts` → NONE；测量命令本地 `npx --no-install vitest`；无外部调用（payload 代码触网属设计 §4 已接受残余风险） |
| 3 | **fail-closed** | ✅ | M3 失败留痕（主指标不丢、coverage 不填 0）、M5 异常仍 teardown、M9 熔断只停测量环、`runCycle` 永不向 propose 抛出 |
| 4 | **主线零写入** | ✅ | M7：源面仅声明的 5 改 + 2 新目录；`rsi_loop.ts` 零 diff；`.devclaw/` 无新账本；无分支/commit/push；worktree 零残留 |
| 5 | **autoApply** | ✅ | 代码 grep（默认 false + `_apply` 仅 true 分支）**+ 运行时** `RSILoop.config.autoApply===false` |
| 6 | **角色面** | ✅ | TestAgent 仅独立验收：未改业务码、未 commit/push/建分支、未还原他人改动；临时验收脚本用后即删 |

---

## 判定

- **M1–M10 全部满足**；六项红线**逐条 ✅**。
- **Status: PASS**（附 DEV-1 MEDIUM，建议 Friday 在收口 commit 前裁定，二者均非阻断项）。
- 若接受 DEV-1 以「调用方约定/文档化」收口 → 可收口 commit 并交 Karen 发 v6.6.0；若选择修复注入 → 请另开小单，我按 diff 做定向复验。

—— Edith 2026-10-13
