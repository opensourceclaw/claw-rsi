# Report: claw-rsi v6.4.0（E4）结构剪枝 + 停滞定向探索深化 — 独立验收

**Status**: pass
**Stage**: TEST
**From**: TestAgent (Edith)
**To**: Friday（Architect）
**Date**: 2026-10-12
**PipelineId**: task-jarvis-v640e4-implement-20261012 ｜ **Project**: claw-rsi
**Refs**: task-edith-v640e4-acceptance-20261012.md, docs/design/v6.4.0-e4-pruning-directed-exploration-design.md, friday-codereview-v640e4-implement-20261012.md, task-jarvis-v640e4-implement-20261012-complete.md
**对象**: 工作树未提交改动（基线 **`26fb9fb`** = v6.3.0 发布 commit；**4 改 + 1 增源 + 3 增测试**）｜ 只验不改

---

## 结论：**7/7 PASS**（E 线收官）

| # | 验收项 | 结果 | 我的独立证据 |
|:-:|--------|:----:|--------------|
| 1 | 合格判定正负向 | ✅ | 自建探针**含 4 组负向**（见下 N1–N4）+ 1 正例 + 边界 |
| 2 | 审计链字段 | ✅ | 五字段**恰**为 `{target, component, window, evidenceRefs, gainSummary}`；`evidenceRefs` = 真实记录 id；`component` = `TARGET_TO_COMPONENT[target]` |
| 3 | R3 抑制 | ✅ | `suppressed:true` ⇒ null；**同数据不抑制 ⇒ 出建议**（对照）；`evaluatePruningAll` 集合内抑制、集合外建议 |
| 4 | 无自动删除执行路径 | ✅ | **`_apply` 仍为 v0.1 no-op**；`pruningSuggestions` 全仓**仅设置/导出、无消费方**；`gates[]` 恒三门、不入 validated/rejected |
| 5 | golden + 基线 git | ✅ | OFF 态 `gates[]` 恰三门、无 `pruningSuggestions` 键；**相对 `26fb9fb`：E1 两 fixture 0 diff、`package.json`/lock 0 diff**；其 E3-OFF deep-equal 判例绿 |
| 6 | GAI 负向 | ✅ | `Object.freeze` 输入 ⇒ 不抛且逐字不变 |
| 7 | 全量 + tsc + build | ✅ | **61 files / 626 passed / 0 failed**；tsc rc=0；build rc=0（626 = 599 + 27，算术吻合） |

---

## 我自建探针（**12/12**，非复跑其用例）

| 用例 | 输入与断言 |
|------|-----------|
| **P 正例** | 3 条有效应记录（`neutral` delta 0 + `regressed` −0.02）且**零正增益** ⇒ **出建议**（target/component 正确）✅ |
| **N1 样本不足** | 仅 2 条有效应记录 ⇒ **null** ✅ |
| **N2 零 effect 记录** | 3 条记录但 `effect: null` ⇒ **null**（走 E2 探索预留）✅ |
| **N3 正增益（improved）** | 含 1 条 `effect:"improved"` ⇒ **null** ✅ |
| **N4 正增益（主键 delta）** | 含 `{healthScore: 0.05}` > ε ⇒ **null** ✅ |
| **边界/ε** | `PRUNE_GAIN_EPS === 0`；delta 恰 **0 ⇒ 非增益**（仍可出建议）；**1e-9 ⇒ 增益**（严格 >）✅ |
| **审计链** | 五字段集合相等；`evidenceRefs === ["ev-a","ev-b","ev-c"]`（**真实 id，未编造**）；`window === {sampleCount:3, minSamples:3, windowSize:10}`；`gainSummary.maxPrimaryDelta === -0.02` ✅ |
| **R3 对照** | 同数据：`suppressed:true ⇒ null` / 缺省 ⇒ 出建议；`evaluatePruningAll(map, new Set(["rl"]))` ⇒ 仅 `["mem"]` ✅ |
| **报告面只读** | OFF：恰三门 + 无 `pruningSuggestions` 键 + `validated+rejected === proposals`；ON（seed 3 条 `regressed` 历史）：出现 `rl` 建议、门仍恰三门、seed 记录**不在** validated/rejected ✅ |
| **GAI** | 冻结 input（含冻结 records 数组）⇒ 不抛且 `JSON.stringify` 前后一致 ✅ |

## 项 4 全仓核查（我亲跑 grep）

```
src/rsi_loop.ts:658   _apply(_proposal) { /* v0.1: no-op. */ }        ← 无自动删除执行路径 ✅
pruningSuggestions 引用：rsi_loop.ts:182/408（设置）· cycle-evidence.ts:89/281-282（导出面）· types.ts:202（类型）
  → 无任何消费/执行/删除路径 ✅
删除/剪枝执行面 grep（delete.*prune | prune.*execute | applyPrun | removeComponent）→ 零命中 ✅
```

## 项 5 基线实证（我用 `26fb9fb`，非 `db2b68f`）

```
$ git diff --stat 26fb9fb -- tests/fixtures/rsi-cycle-minimal.json tests/fixtures/rsi-cycle-candidates.json  → 0 行 ✅
$ git diff --stat 26fb9fb -- package.json package-lock.json                                                    → 0 行 ✅
```

## 项 7 全量（本机亲跑）

```
$ npx vitest run   → Test Files 61 passed (61) ｜ Tests 626 passed (626) ｜ 0 failed ｜ exit 0
$ npx tsc --noEmit → rc=0        $ npm run build → rc=0
```
（61 = 58 + 3、626 = 599 + 27，与 Friday 复核逐项吻合）

---

## E1–E4 四期验收状态总览（收官归档）

| 期 | 主题 | 版本 | 我的验收回执 | 结果 |
|:--:|------|------|--------------|:----:|
| **E1** | 证据六元组（candidateEvidence flag，缺省关） | **v6.1.0**（已发布，bump `db2b68f`；tag `v6.1.0`；workflow run 38192749126 success） | `task-edith-v7e1-acceptance-20261012.md` | ✅ **PASS 8/8** |
| **E2** | 退火编辑预算 + Leakage Critic | **v6.2.0**（已发布） | `task-edith-v620e2-acceptance-20261012.md` | ✅ **PASS 8/8** |
| **E3** | 选择侧三门 × ModularRSI 验证门 | **v6.3.0**（已发布） | `task-edith-v630e3-acceptance-20261012.md` | ✅ **PASS 7/7** |
| **E4** | 结构剪枝建议（报告面）+ 停滞定向探索深化 | **v6.4.0**（本单，待发布） | 本回执 | ✅ **PASS 7/7** |

**E 线共同纪律逐期确认**：feature flag 分层（缺省关）+ 关闭态 golden 链锁定（rc.3 → v6.1.0 → v6.2.0 → v6.3.0）+ GAI 只读 + 零新依赖 + 常量面标「保守默认待回填」——**四期全绿，golden 链逐级成立**。

## Issues / 观察

| ID | 级别 | 内容 |
|----|:----:|------|
| OBS-E4-1 | INFO（已裁登记项） | 「反向探索优先级」未实现 → Friday 已裁为**范围削减·登记项**（T3 数据回填后如需激活，`_exploreReserveSet` 优先级一行级改动）。我复核其**不构成判据缺口**：R3 抑制（集合内不剪）已独立实现且对照可验 ✅ |
| OBS-E4-2 | INFO（语义一致性） | 抑制的结构冗余（预留集合 = 零记录 target，本就不合格）已由 Friday 确认保留为**防御性显式实现**；我实测两路均返回 null，无冲突 ✅ |
| OBS-E4-3 | INFO（我） | 我探针末例首版误用 CJS `require("../src/history-store.js")` 致模块解析错、且误以为 ON 态必有 `pruningSuggestions` 键（实现为**空则省略**，字节纪律）；改用 `import` + seed 真实历史后 12/12。如实记录，非实现问题 |
| — | INFO | 常量面 `PRUNE_WINDOW=10`/`PRUNE_MIN_SAMPLES=3`/`PRUNE_GAIN_EPS=0.0` 均标「保守默认，待数据回填」；count 窗口径与 E2 `isStagnant` 先例一致 ✅ |

## 红线合规

- **只验不改**：未改任何产品/测试/hook 代码；探针文件已删除（`tests/__ed_*` 残留 0）。
- **工作树原样**：验收后仍为 **4 改 + 1 增源 + 3 增测试**；**未 commit、未 push**。
- **数字全部来自我亲跑**；未采信实现方/评审方数字；临时物（`/tmp/rsi640.log`）已清理。

**结论**：**v6.4.0(E4) 7 项验收全通过（PASS）——E 线四期收官** → 可交 Friday 收口 commit → Karen 发 v6.4.0。

—— Edith / TestAgent 2026-10-12
