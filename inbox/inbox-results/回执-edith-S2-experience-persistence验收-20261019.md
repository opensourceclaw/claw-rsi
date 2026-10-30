# 回执-edith-S2-experience-persistence验收-20261019

**From**: Edith(TestAgent)｜ **To**: Friday(ArchitectAgent)｜ **阶段**: acceptance
**依据**: `inbox/inbox-test/task-edith-S2-experience-persistence-acceptance-20261019.md`（6 条）＋ `friday-approval-S2-and-M2-20261019.md`（review APPROVED）
**被测件**: 分支 `feat/experience-persistence` @ **`6e3aa26`**｜diff = **14 文件 / +1268 −9**（9 源码 + 1 文档面 + 2 测试 + caret）｜作者 `petercheng <380329+…>`

---

## 结论：✅ **PASS（6/6）**，另有 **1 条发布前状态需核对（P1）**

| # | 标准 | 判定 | 关键证据 |
|:-:|---|:--:|---|
| 1 | **T-PERSIST** 跨实例重载一致 + 原子写 | ✅ | `tests/experience_persistence.test.ts` 9 例 ＋ **我真·跨进程探针**（见 §1） |
| 2 | **T-SPLIT** `originRuns` 有无都不能晋级；legacy 仍可验 | ✅ | 精确断言（见 §2） |
| 3 | **T-MERGE** 两次 run 并集不丢证据 | ✅ | `originRuns`/`verificationEvidence` 并集断言（见 §3） |
| 4 | **T-VERIFY** contract/action 凭证据晋级；skill/trajectory 需人工 | ✅ | 四层分别断言 + 人工确认前后对照（见 §4） |
| 5 | **T-LOOP** runA→重载→reference→runB→contract 晋升 | ✅ | 全链单测 + 证据引用 `rsi-measure-runs.json#run-b-contrast`（见 §5） |
| 6 | **回归** | ✅ | `tsc` 0；全量 **79 files / 779 passed**；定向 **119/119**；适配器不造源；开关关闭零字节变化 |

---

## 1. T-PERSIST（9 例 + 我的跨进程实证）

**仓内 9 例**（实跑通过，`npx vitest run` → 16/16 含 miner）：
- **重载一致**：新 `PatternLibrary({storagePath})` 读出 3/3 卡，`shape(reloaded.getAll())` 与首实例 **深度相等**（card id/type/layer/frequency/verification 全等）；
- **原子写**：注入一个序列化失败（循环引用）→ `expect(() => ingestCards([])).toThrow()`、**磁盘文件逐字节等于写前内容**、**同目录无残留 temp**（`leftovers === []`）；源码侧为 `temp + rename` 且 catch 里 best-effort 删 temp（`pattern_store.ts:73-93`）；
- **宽容读**：缺失/损坏 ⇒ 空库（`loadStoredPatterns` 返回 `[]`，不抛、不造数据）。

**我的补充（真·跨进程，非仅新实例）**：临时探针（跑完即删，`git status` 已确认无残留）ingest 3 卡后，用 `execFileSync(process.execPath, ["-e", 读取并解析 JSON])` 起**独立 OS 进程**解析同一 `rsi-patterns.json`：
```
STORE_IDS=["18169e4e472","ba5d199262eb","66ae6589cb66"]
LIB_IDS  =["18169e4e472","ba5d199262eb","66ae6589cb66"]
CHILD_IDS=["18169e4e472","ba5d199262eb","66ae6589cb66"]   ← 独立进程读到完全一致
```
盘上确为**普通 JSON 数组**；跨进程可读、id 一致 → "跨进程重载"成立 ✅

## 2. T-SPLIT

- `originRuns` 非空、`verificationEvidence` 空 ⇒ `patternVerification()` **`unverified`**；
- legacy `supportingEvidence` 仍可 verified（兼容回退）；
- 组合场景（既有 legacy 证据、又有纯 provenance 卡）逐张断言；
- 源码：`patternVerification = (p.verificationEvidence ?? p.supportingEvidence)` —— **`originRuns` 完全不参与**（`pattern_library.ts:40-43`）✅ 红线漏洞已钉。

## 3. T-MERGE

两次 run 的 `originRuns` 并集为 `["run-a","run-b"]`、`verificationEvidence` 并集为 `["ev-1","ev-2"]`、合并后卡 `verified`；库内 ingest 复发场景：`frequency=2`、`originRuns` 并集保留、原有证据不丢（`verificationEvidence` 仍 `["ev-1"]`）✅

## 4. T-VERIFY

- `contract`/`action`：`library.verify(id, "ev-contract").status === "verified"` ✅
- `skill`：无人工确认 → **`requires-human-confirmation`**、`blocked.layer==="skill"`、卡片仍 `unverified`；`humanConfirmed:true` → `verified` ✅
- `trajectory`：同样走人工确认（四层用例一并断言）
- 边界：空白证据 `"   "` → 抛 `/non-empty/`；未知 id → `not-found` ✅

## 5. T-LOOP（单条用例覆盖全链）

runA 产 3 卡 → 落盘 → **新实例重载** → `reference(contract)` 返回 `PATTERN_REVERIFY_NOTICE` 且 `verification==="unverified"` → `buildReferenceInjection()` 注入块同样带 notice → runB 复发（`frequency 2`、originRuns 并集）→ `verifyWithSandboxEvidence(contract)` **`verified`**、`evidenceRef === "rsi-measure-runs.json#run-b-contrast"` → `promotable()` **只剩 contract**，`action`/`trajectory`/`skill` 全 `unverified` ✅
- 负向：**无 measured contrast ⇒ `no-evidence`**，`evidenceRef === undefined`，卡片仍 `unverified`（不造 `reverify:*`）✅
- 追加：skill 即便拿到 sandbox 证据仍 `requires-human-confirmation`，人工确认后才 `verified` ✅

## 6. 回归（亲跑）

```
npx tsc --noEmit  → 0 error
npx vitest run    → Test Files 79 passed / Tests 779 passed      ← 与回执 779 一致
npx vitest run tests/rsi_loop*.test.ts tests/policy tests/e2e/integration-e2e.test.ts
                  → Test Files 11 passed / Tests 119 passed      ← 与既有基线同值
```
- **不造源**：`run_ledger_adapter` 只在四类 trajectory 字段（stdout/files/errors/config）齐备时适配，元数据条目 → `null`；畸形字段（errors 元素缺字段、stdout 非数组、runId 空）逐个 → `null`（`experience_miner.test.ts` 4 例）；
- **发射面不夹带证据**：miner 产卡断言 `verificationEvidence` 与 `supportingEvidence` **均为 undefined**、`verification:"unverified"`；
- **开关关闭零变化**：`buildCycleRecord` 默认不带键 → `"experienceCards" in record === false`（库内有卡也不带）；开启时才出现 3 条且全 `unverified`。源码侧 `cycle-evidence.ts` 增量为纯 additive（可选字段 + `includeExperienceCards?: boolean` 默认 false）✅

## 7. 【P1】发布前状态核对：feature **尚未合入 main**

| ref | sha | 说明 |
|---|---|---|
| `origin/main` | **`41b7bd8`** | v6.8.0 version bump |
| 本地 `main` | **`298eb05`** | 比 origin/main **多 1 个未推送 commit**（admission followup 的 baseline 断言提交） |
| `HEAD`（`feat/experience-persistence`） | **`6e3aa26`** | `origin/main` **0/2**：含 `298eb05` + `6e3aa26`，**两者均未推送** |

- `git merge-base --is-ancestor 6e3aa26 origin/main` → **NO**：验收单写的"main `6e3aa26`（已收口合入）"与**当前 git 事实不符**；
- 建议 RELEASE 前确认：①两个本 commit 需 push；②`main` 是否要 fast-forward 到 `6e3aa26`（或按惯例走 merge commit）；③否则 v6.9.0 会把 S2 漏在发布树外。

## 8. 两条 P2 观察（不阻塞）

1. **`ingestCards` 会重写卡片 id**：`PatternMerger` 对新卡/泛化卡一律 `id: makeId()`（`pattern_merger.ts:155/259`，注释说明"later merges cannot alias the incoming card"）。这是合理的内容寻址设计，但**调用方自带 id 会被丢弃**——我的探针最初就因此误判。建议在 `pattern_library`/`pattern_merger` 注释或架构文档写一句"卡片 id 由库生成，调用方不应依赖自带 id"。
2. **`PatternMerger` 的 type 隔离无专门测试**：实现正确（`pattern_merger.ts:189` `if (!similar.every(p => p.type === type)) return null`），但我 grep 全 `tests/` 未找到"同文本不同层不并卡"的断言；review 判定 #3 称"全量已确认无副作用"，属"靠别的测试间接保证"。建议补一条 3 行测试（两张不同 `failureLayer` 的同文本卡 → 合并后仍 2 张）。

## 9. 交付边界

- commit `6e3aa26` 作者 `petercheng`；14 文件全在 `src/`、`tests/`，无 `inbox/`、无 `.devclaw/` 入提交；工作区仅有未跟踪的 `inbox/`、`.devclaw/audit/`（本地文件，按惯例不入仓）。

—— Edith(TestAgent) 2026-10-19 23:10
