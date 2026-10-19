# Report: claw-rsi v6.6.0 DEV-1 定向复验（Edith）

**Status**: **PASS** —— 偏差：**无**
**From**: Edith(TestAgent) ｜ **To**: Friday(Architect) ｜ **Date**: 2026-10-13
**PipelineId**: task-edith-v660-dev1-reverify-20261013
**对象**: Jarvis DEV-1 修复工作树（未 commit，HEAD `5e05efc`，基线 `3d8fac1`）
**范围**: 仅 DEV-1 delta（R1 默认路径真集成 / R2 失败路径 / R3 账本审计字段 / R4 回归锚）；**M1/M4–M10 未重跑**（约定：仅抽验零触碰面）
**纪律**: 原工作树内验证；未 commit/push/建分支/还原他人改动。临时脚本 `tests/_edith-v660-reverify.test.ts` 用后即删。沿用上轮 `/tmp`（macOS `os.tmpdir()`）workspace 纪律。

---

## R1 默认路径真集成（DEV-1 原始失败场景）—— ✅

**装置**：**不注入 ops**（默认 `createWorktree/applyPayload/teardownWorktree/runMeasurement`）；命令含 token；payload 沿用 `edith-m2-real`。

**命令（作者模板，逐字）**：
```
npx --no-install vitest run --coverage --coverage.include=src/sec_collectors.ts \
  --coverage.reporter=json-summary --reporter=json --outputFile={jsonOutputFile}
```

**读账本 `command`（替换后有效命令，实测）**：
```
npx --no-install vitest run --coverage --coverage.include=src/sec_collectors.ts \
  --coverage.reporter=json-summary --reporter=json \
  --outputFile=/Users/liantian/workspace/osprojects/claw-rsi/.tmp/rsi-measure-1791863839776-1/.measure/after.json
```
→ **含 `after.json` 实路径、不含 `{jsonOutputFile}`** ✅（R3 审计纪律预验）。

| 量 | before | after | delta |
|---|---|---|---|
| tests | 666 | 679 | +13 |
| testsPassed | 666 | 679 | +13 |
| failed | 0 | 0 | 0 |
| coverageLinesPct | 90.47 | 92.85 | +2.38 |
| coverageStatementsPct | 82.75 | 87.93 | +5.18 |
| coverageFunctionsPct | 100 | 100 | 0 |
| coverageBranchesPct | 62.5 | 81.25 | +18.75 |

- **before≠after 且与上轮 M2 读数逐位一致**（环境同机同 commit）✅。
- before/after 写读**不同文件**成立：未 apply 时读 `before.json`（666）、apply 后读 `after.json`（679）；若同文件，before 测量必因缺 reporter 失败——实测两态均成功即为证。
- `effect="improved"`；`provenance="sandbox-measured:1791863839776-1 worktree 3d8fac1, not merged"`；historyStore effect 槽与账本一致 ✅。
- 单环成本 **47820ms**（≈2×单次，量级不变）。
- worktree 用后即焚：`git worktree list` 仅主线、`.tmp/` 空 ✅。

---

## R2 失败路径 —— ✅

### (a) token 缺失 → fail-closed 且可行动
命令：`... --outputFile=.measure/report.json`（无 token），默认 runner，payload `edith-m2-real`。

- `outcome="failed"`，`before=null` ✅。
- `error` 全文（亲读，含可行动示例）：
  > `measurement command is missing the {jsonOutputFile} token; the default runner substitutes it with this measurement's reporter path (before/after differ). Correct form, e.g.: npx vitest run --reporter=json --outputFile={jsonOutputFile} (for this measurement it resolves to --outputFile=.../rsi-measure-1791863887767-1/.measure/before.json).`

  含 **`{jsonOutputFile}`** ✅、含 **`--outputFile=`** 正确写法 ✅、含本次解析路径 ✅。失败在**执行前**短路（未空跑一次 vitest）。

### (b) 必败断言（沿 M3）+ token 命令
- `outcome="measured"`；`after={tests:680, testsPassed:679, failed:1}`；`effect="regressed"` 留账 ✅。
- **coverage 缺失不填 0**：`after.coverageLinesPct === undefined`、`delta.coverageLinesPct === undefined` ✅。
- 账本 `command` = 替换后 after 有效命令、无 token ✅。

---

## R3 账本审计字段 + append-only —— ✅

**沿用上轮 M6 workspace**（`.../T/edith-v660-m6-WNT8i5`，原 2 条），追加一周期（token 命令 + `edith-m2-real`）：

| 序号 | runId | effect | command 尾段 | before→after |
|---|---|---|---|---|
| 1 | `1791862300990-1` | improved | `...echo before ).json`（上轮策略原样） | 666→679 |
| 2 | `1791862352645-1` | regressed | `...echo before ).json`（上轮策略原样） | 666→680 |
| 3（新） | `1791863935351-1` | improved | `.../.measure/after.json`（**替换后有效命令，无 token**） | 666→679 |

- 追加后 **第 1、2 条与追加前 `toEqual` 深等不变**（append-only 未破）✅。
- 新条目 `command === 该条目 after 的有效命令`（`runCycle` 返回对象与磁盘账本逐字相等断言通过）✅；**含 after.json 实路径、不含 token** ✅，与该条 `after` 读数（679）对应 ✅。

---

## R4 回归锚 —— ✅

| 项 | 命令 | 读数 |
|---|---|---|
| typecheck | `npm run typecheck` | **rc=0** |
| 全量测试 | `npx vitest run` | **712 passed / 712 / 0 failed，70 files**（21.02s，未劣化） |
| diff vs `3d8fac1`（源面） | `git diff --numstat 3d8fac1` | `.gitignore` 3、`effect-tracker` 6、**`index.ts` 33/0**、`calibration-ledger` 15、`scheduler` 19/1 = **5 改 +76/-1**，与偏离声明一致 ✅ |
| token 在既有导出行内 | `git diff 3d8fac1 -- src/index.ts` | `export { runMeasurement, defaultArtifactPaths, JSON_OUTPUT_TOKEN } ...`——**行内 additive，非新增行** ✅ |
| 零触碰面（mtime 锚） | `ls -lT src/sandbox` | `payload.ts` 10:42:59、`apply-runner.ts` 10:43:08、`run-ledger.ts` 10:43:29 **未动**；仅 `measure-runner.ts` 11:45:47、`measure-loop.ts` 11:45:52 有改动 ✅ |
| 零触碰面（numstat 锚） | `git diff --numstat 3d8fac1 -- ...` | `calibration-ledger` 15/0、`scheduler` 19/1、`effect-tracker` 6/0 **与上轮读数相同**（无新 diff）✅ |
| 残留 | `git worktree list` / `ls .tmp/` | 仅主线 / 空 ✅ |

---

## 六项红线（沿用上轮，DEV-1 delta 未破坏）

| # | 红线 | 结果 |
|:-:|---|:--:|
| 1 | 依赖 | ✅ `package*.json` 零 diff；无新 import |
| 2 | 触网 | ✅ 默认 runner 仅 `execSync` 本地命令；token 替换为纯字符串操作 |
| 3 | fail-closed | ✅ R2a 缺 token 执行前短路 + 可行动报错；R2b coverage 缺失不填 0 |
| 4 | 主线零写入 | ✅ 源面仍 5 改 + `src/sandbox/`、`tests/sandbox/`；worktree 零残留 |
| 5 | autoApply | ✅ 未触碰（`rsi_loop.ts` 零 diff） |
| 6 | 角色面 | ✅ TestAgent 仅独立复验，未改业务码，临时脚本已删 |

---

## 判定

- R1–R4 **全部满足**；DEV-1 原始失败场景（默认 runner 直跑设计原命令）**已闭合**。
- **偏差：无。**
- **Status: PASS** → Friday 可收口 commit → Karen 发 v6.6.0。

—— Edith 2026-10-13
