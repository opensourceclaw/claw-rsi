# Report: claw-rsi v6.3.0（E3）选择侧三门 × ModularRSI 验证门 — 独立验收

**Status**: pass
**Stage**: TEST
**From**: TestAgent (Edith)
**To**: Friday（Architect）
**Date**: 2026-10-12
**PipelineId**: task-jarvis-v630e3-implement-20261012 ｜ **Project**: claw-rsi
**Refs**: task-edith-v630e3-acceptance-20261012.md, docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md, friday-codereview-v630e3-implement-20261012.md, task-jarvis-v630e3-implement-20261012-complete.md
**对象**: 工作树未提交改动（基线 **`b6d555f`** = v6.2.0 发布 commit；**4 改 + 1 增源 + 3 增测试**）｜ 只验不改

---

## 结论：**7/7 PASS**

| # | 验收项 | 结果 | 我的独立证据 |
|:-:|--------|:----:|--------------|
| 1 | 非补偿性合取 · 独立否决 | ✅ | 自建输入（见下 P1）：**高 S′ 不可买成本豁免**；`c` 过后 domainGuard 仍可独立拒 |
| 2 | ν 判例（cog≡0 / mem=1） | ✅ | P2：`isStructuralNovelty` + 同参 ΔS/ΔC 下 ν 切换 ⇒ 拒/过 |
| 3 | 门序与门面 | ✅ | P3：全关**恰三门且无 E3 字段**；selectionGates ON ⇒ 三新门在前；domainGuard ON ⇒ 单门三段；双开+leakage ⇒ **8 门终序** |
| 4 | degraded 语义 | ✅ | P4：S′ 缺源⇒skip-degraded 不拒；缺标定⇒`degraded`+`UNCALIBRATED`；塑形/成本单源缺⇒degraded；成本双源⇒`provisional` |
| 5 | golden + 基线 git 实证 | ✅ | 全关 `_evolve` 三门无 `rejections`；**相对 `b6d555f`：E1 两 fixture 0 diff、`package.json`/lock 0 diff** |
| 6 | GAI 负向 | ✅ | P6：`Object.freeze` 输入传入两门 ⇒ 不抛且逐字不变 |
| 7 | 全量 + tsc + build | ✅ | **58 files / 599 passed / 0 failed**；tsc rc=0；build rc=0（599 = 565 + 34 新例，算术吻合） |

---

## 我自建探针（**14/14**，输入非复跑其用例）

| 组 | 我的输入与断言 |
|----|----------------|
| **P1 独立否决** | `evaluateSelectionGates({component:"context-management", sPrime:1.0, deltaS:0.5, deltaC:0.2, deltaCalibrated:true})` → floor **过**、shaping **过**（c=0.5−0.2+0=0.3>0）、**cost 拒**（`selection:cost-over-band`，band=0+0.1×0.5=0.05 < 0.2）→ **高分不能换取成本豁免** ✅<br>`evaluateDomainGuard({program:true, generalization:true, execution:false})` → **拒**，segments = `[pass, pass, fail]` ✅；三段全过 ⇒ 不拒 ✅ |
| **P2 ν** | `isStructuralNovelty("memory")===true`、`("context-management")===false`；同参 `shapingGate(0.05,0.06,0)` ⇒ **拒**（`shaping-nonpositive`，c=−0.01）、`shapingGate(0.05,0.06,1)` ⇒ **过**（c=0.99） ✅ |
| **P3 门序/门面** | 经 `RSILoop._evolve` 真路径读 `auditLog[0].validationResult.gates`：全关 ⇒ 恰 `[safety, plausibility, governance]` 且三门**均无** `segments`/`degraded`/`provisional` 键；`selectionGates` ⇒ `[noiseFloor, shaping, cost, safety, …]`；`domainGuard` ⇒ `[domainGuard, safety, …]` + 三段 `skipped-degraded`；**双开 + leakage ⇒ `[leakage, domainGuard, noiseFloor, shaping, cost, safety, plausibility, governance]`** ✅ |
| **P4 degraded** | `noiseFloorGate(null, true)` ⇒ `passed+degraded+UNSOURCED`（不拒）；`(S★,false)` ⇒ `passed+degraded+UNCALIBRATED`；`(S★−δ−0.001,false)` ⇒ **拒但 degraded=true**（审计可见临时性）；`shapingGate(null,1,0)`/`(1,null,0)` 与 `costGate(null,1)`/`(0.01,null)` ⇒ **均 degraded 不判**；`costGate(0.01,1.0)` ⇒ `passed+provisional` ✅；`resolveCostDelta`：`{tokens:5,attempts:99}→5`、`{attempts:99}→99`、`{}→null`（不编造） ✅ |
| **P6 GAI** | 冻结的 `SelectionGateInput` / `DomainGuardInput` 传入 ⇒ **不抛**且 `JSON.stringify` 前后逐字相同 ✅ |

## 实现方新判例（复跑，旁证）

```
tests/selection_gates.test.ts + noise_floor_calibration.test.ts + rsi_loop_e3_golden.test.ts → 3 files / 34 passed
```

## 项 5 基线实证（我独立核查，注意基线用 `b6d555f`）

```
$ git diff --stat b6d555f -- tests/fixtures/rsi-cycle-minimal.json tests/fixtures/rsi-cycle-candidates.json  → 0 行 ✅
$ git diff --stat b6d555f -- package.json package-lock.json                                                    → 0 行 ✅
全关 _evolve：proposals 非空、门面恰 3 门、无 rejections 键 ✅
```

## 项 7 全量（本机亲跑）

```
$ npx vitest run   → Test Files 58 passed (58) ｜ Tests 599 passed (599) ｜ 0 failed ｜ exit 0
$ npx tsc --noEmit → rc=0        $ npm run build → rc=0
```
（58 文件与 Friday 复核一致；599 = v6.2.0 基线 565 + 新增 34，逐项可复算）

---

## Issues / 观察

| ID | 级别 | 内容 |
|----|:----:|------|
| OBS-E3-1 | INFO（设计已知，非缺陷） | 噪声底 δ 与成本带 β0/β1 均为 **DESIGN 常量（非实测）**，代码显式标注；δ 未标定 ⇒ 判据带 `degraded+uncalibrated` 双标记、成本带内通过标 `provisional` —— 与既有「β-involved pass 标 provisional」纪律同构，审计面可辨临时性。后续数据回填轮应替换为实测值 |
| OBS-E3-2 | INFO（边界语义） | `noiseFloorGate` 判据为 **`sPrime < S★ − δ`** ⇒ **等号落通过侧**（含边界通过）。我实测 `S★−δ−0.001` 拒、`S★−δ` 过。若下游希望「贴底即拒」，需另裁；当前实现与设计式一致，**非缺陷** |
| — | INFO | `evaluateSelectionGates` 的返回序固定 `[noiseFloor, shaping, cost]`，与 loop 侧插位一致；domainGuard 为**单门三段**、三门各自成门的不对称与裁定 #1 一致，实测吻合 |

## 红线合规

- **只验不改**：未改任何产品/测试/hook 代码；探针文件已删除（`tests/__ed_*` 残留 0）。
- **工作树原样**：验收后仍为 **4 改 + 1 增源 + 3 增测试**；**未 commit、未 push**。
- **数字全部来自我亲跑**；未采信实现方/评审方数字；临时物（`/tmp/rsi630.log`）已清理。

**结论**：**v6.3.0(E3) 7 项验收全通过（PASS）** → 可交 Friday 收口 commit → Karen 发 v6.3.0（E 线 3/4）。

—— Edith / TestAgent 2026-10-12
