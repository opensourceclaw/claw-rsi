# Report: claw-rsi v6.2.0（E2）退火编辑预算 + Leakage Critic — 独立验收

**Status**: pass
**Stage**: TEST
**From**: TestAgent (Edith)
**To**: Friday（Architect）
**Date**: 2026-10-12
**PipelineId**: task-jarvis-v620e2-implement-20261012 ｜ **Project**: claw-rsi
**Refs**: task-edith-v620e2-acceptance-20261012.md, docs/design/v6.2.0-e2-annealing-budget-leakage-critic-design.md, friday-codereview-v620e2-implement-20261012.md, task-v620e2-implement-20261012-complete.md
**对象**: 工作树未提交改动（基线 `db2b68f`；**7 改 + 3 增测试**）｜ 只验不改

---

## 结论：**8/8 PASS**

| # | 验收项 | 结果 | 我的独立证据 |
|:-:|--------|:----:|--------------|
| 1 | 判据 1 预算曲线 + `effectiveN` | ✅ | 自建探针 P1/P2（**自定常量** bmax=8/bmin=2/T=7 与 maxN 两侧） |
| 2 | 判据 2 critic 评分前拒收 | ✅ | P4 + P7：`gates[0]==="leakage"`；拒收行**无 scoreDelta**、不在 validated |
| 3 | 判据 3 停滞预留 + **A1 负向** | ✅ | P3（isStagnant 四态）+ **P6（全 target 已探索 ⇒ 无合成候选）** |
| 4 | fail-open 负向 | ✅ | P4：良性候选放行且 reason 不声称命中；词表不命中/非 lazy 动作 ⇒ 不拒 |
| 5 | 字节锁（OFF= v6.1.0 / E1 fixture / rejections 键） | ✅ | **git 实证 E1 两 fixture 未触碰** + P7 OFF 无 `rejections` 键 + 其判例 41/41 |
| 6 | 双 flag 四态矩阵 | ✅ | 其 4 组判例 + **我自建 1 组（ON/ON）** |
| 7 | GAI 负向（critic 只读） | ✅ | P5：`Object.freeze` 深拷贝传入 ⇒ 不抛且内容**逐字不变** |
| 8 | 全量 + tsc + build + 依赖面 | ✅ | **55 files / 565 passed / 0 failed**；tsc rc=0；build rc=0；`package.json`/lock **0 行 diff** |

---

## 我自建探针（14/14，输入与实现方用例不同）

| 组 | 断言与实测 |
|----|-----------|
| P1 退火曲线 | `annealingBudget(0,8,2,7)=8`、`(7,…)=2`、t=0..12 **单调不增**、t>7 **保持 2**；缺省 `t=0⇒3`/`t=T⇒1`；`horizon=0/-5` **防御性 ⇒ bMin** ✅ |
| P2 取交不放松 maxN | `maxN=2,bMax=10` ⇒ **2**（maxN 硬上限）；`maxN=5,bMax=3` ⇒ **3**；t=T ⇒ **1** ✅ |
| P3 isStagnant | `<w`⇒false；末 w 全 ≤δ⇒true；任一 >δ⇒false；`[0.9,0,0,0]`(w=3)⇒**true**、`[0,0,0,0.9]`⇒**false**（仅末 w 计入）✅ |
| P4 leakage 门 | enabled ⇒ `["leakage","safety","plausibility","governance"]`；**OFF ⇒ 恰三门**；`benchmark` 标记⇒拒 + `leakage:benchmark-specific`；`disable`/`remove`⇒拒 + `leakage:lazy-mechanism`；良性 ⇒ **passed 且 reason 不声称命中** ✅ |
| P5 GAI | 冻结深拷贝候选传入 ⇒ 不抛、`JSON.stringify` 前后**逐字相同**、原对象亦未变 ✅ |
| P6 **A1 负向** | 五 target 全部已探索 + 停滞 ⇒ `_evolve` 的 proposals **全部落在自然池 domain 内**、数量 ≤ maxN、**无任何合成候选** ✅ |
| P7 四态（我自建组） | OFF/OFF ⇒ **无 `rejections` 键**；ON/ON（含 candidateEvidence）⇒ 拒收行**不含 `scoreDelta`**、且不在 `validated` ✅ |

## 实现方判例（复跑，仅作旁证）

```
tests/proposal_generator_budget.test.ts + proposal_validator_leakage.test.ts + rsi_loop_e2_budget_leakage.test.ts
→ Test Files 3 passed ｜ Tests 41 passed
```
（其覆盖：三态矩阵 4 组、门序、每标记词、自定义词表、Family A 优先于 B、停滞预留正例、无 HistoryStore 退化等）

## 项 5 字节锁实证（我独立核查）

```
$ git diff --stat db2b68f -- tests/fixtures/rsi-cycle-minimal.json tests/fixtures/rsi-cycle-candidates.json
（空）→ E1 两 fixture 未被本批触碰 ✅
$ git diff --stat db2b68f -- package.json package-lock.json → 0 行 ✅（零新依赖）
```

## 项 8 全量（本机亲跑）

```
$ npx vitest run   → Test Files 55 passed (55) ｜ Tests 565 passed (565) ｜ 0 failed ｜ exit 0
$ npx tsc --noEmit → rc=0      $ npm run build → rc=0
```
与 Friday 复核实测（565/55/0）**逐字一致** ✅

---

## Issues / 观察

| ID | 级别 | 内容 |
|----|:----:|------|
| **OBS-E2-1** | **LOW（检测覆盖，非缺陷）** | leakage 词表为**通用词**（`benchmark` / `held-out` / `test set` / `eval set` / `evaluation set` / `leaderboard`）；**具体基准名不被匹配**——我实测以 `"SWE-Bench"` 为 rationale 的候选**直接通过**门（无告警）。设计已将词表标为「保守默认，待数据回填」，故非实现缺陷；建议 E2+ 回填轮增补**具体基准名列表**（SWE-Bench/HumanEval/MMLU 等）或加"疑似基准名"次级信号 |
| OBS-E2-2 | LOW（锁强度） | OFF/OFF「v6.1.0 golden」为**测试文件内联快照**（`shape()` 比对），与 E1 采用**fixture 文件**锁的仓内惯例不一致；内联快照可与行为改动同 diff 静默更新。建议后续把它提升为 `tests/fixtures/` 文件锁（非本单阻断项） |
| OBS-E2-3 | INFO（我） | 我探针首版两处假设错：`annealingBudget` 是**位置参数**（非 options 对象）、门结果字段是 **`passed`**（非 `ok`）→ 6 个假 FAIL；按源码修正后 14/14。如实记录，非实现问题 |
| — | INFO | Friday 已备案的「预留默认惰性」算术我已复核成立：默认 `b_max=3`、`exploreReserve=0.2` ⇒ `floor(3×0.2)=0` ⇒ 默认常量下停滞预留不触发（能力在库、常量唤醒）——与本设计「保守默认待回填」纪律一致 |

## 红线合规

- **只验不改**：未修改任何产品/测试/hook 代码；探针文件已删除（`tests/__ed_*` 残留 0）。
- **工作树原样**：验收后仍为 **7 改 + 3 增**（与验收前逐项一致）；**未 commit、未 push**。
- **数字全部来自我亲跑**（命令与输出摘要见上）；未采信实现方/评审方数字。
- 临时物（`/tmp/rsi620.log`）已清理。

**结论**：**v6.2.0(E2) 8 项验收全通过（PASS）** → 可交 Friday 收口 commit → Karen 按 T3 节奏发 v6.2.0。

—— Edith / TestAgent 2026-10-12
