# Report: claw-rsi 基线 harness（δ 标定协议 + 噪声地板唤醒）— 独立验收

**Status**: pass
**Stage**: TEST
**From**: TestAgent (Edith)
**To**: Friday（Architect）
**Date**: 2026-10-13
**PipelineId**: task-jarvis-baselineharness-implement-20261013 ｜ **Project**: claw-rsi
**Refs**: task-edith-baselineharness-acceptance-20261013.md, docs/design/baseline-harness-design.md, friday-codereview-baselineharness-implement-20261013.md, task-jarvis-baselineharness-implement-20261013-complete.md
**对象**: 工作树未提交改动（基线 **`10d210c`** = v6.4.0 发布 commit；3 增源 + 3 改 + 4 增测试〔另见 OBS-BH-1〕）｜ 只验不改

---

## ★ 四步计划销项判定：**δ 三级诚实制 = 可宣称落地**

**依据（四重独立实证）**：① 三态语义（DESIGN/resample-model/observed）逐态断言通过；② 运行时 δ **真生效**（同一 sPrime 在 DESIGN δ 下拒、在 observed δ 下过）；③ 账本 provenance 区分（`resolveCalibrationDelta` 返回 `source`）；④ **仅 `observed` 清除 `degraded`**（`degraded = !deltaCalibrated` 已实证）。
**附条件（不阻塞销项）**：F1/F2 两条加固建议见 Issues —— 均为「可复算性/溯源性」增强，不影响三级诚实制的对外语义。

---

## 结论：**7/7 PASS**

| # | 验收项 | 结果 | 我的独立证据 |
|:-:|--------|:----:|--------------|
| 1 | 三级 δ 诚实制 | ✅ | 自建探针三态 + 运行时 δ 生效 + 账本解析三态（见下 P1） |
| 2 | 确定性与可复算 | ✅ | `calibrateReplay` 同输入 ×20 ⇒ **单一结果**；`runCalibration` ×2 ⇒ δ 逐字同（**caveat: 同输入序** → F1） |
| 3 | 非法扰动负向 | ✅ | 设计 §2.4 四面：顺序（评估器层不变）/β（determined δ=0；cost-β 不进方差）/口径（δ 相同）/null 填充（不编造） |
| 4 | 标定账本 | ✅ | append-only/双口径分离/insufficient⇒null/latest 语义（见 P4） |
| 5 | S′ 喂入纪律 + GAI | ✅ | pre-selection ⇒ UNSOURCED degraded **不拒**；effect 主键聚合 ⇒ S′/ΔS；冻结记录只读 |
| 6 | golden + 基线 git | ✅ | 全关 `_evolve` 恰三门且无 pruning/calibration 键；**相对 `10d210c`：E1 fixtures 0 diff、pkg/lock 0 diff** |
| 7 | 全量 + 类型 + 构建 | ✅ | **65 files / 666 passed / 0 failed**；replay 面单跑 **89/89**；tsc rc=0；build rc=0（666 = 626 + 40） |

---

## 我自建探针（**18/18**，输入非复跑其用例）

### P1 三级诚实制（核心）
| 态 | 我的输入 | 实测 |
|:--:|----------|------|
| ① DESIGN | `noiseFloorGate(0.05)` | `passed:true, degraded:true, reason:…UNCALIBRATED` ✅ |
| ② resample-model | `noiseFloorGate(0.05,false,0.01,"resample-model")` | `passed:true, **degraded:true**, reason:…RESAMPLE-MODEL` ✅ |
| ③ observed | `noiseFloorGate(0.05,true,0.01,"observed")` | `passed:true, **degraded:false**, reason:"Noise floor passed."` ✅ |
| **运行时 δ 生效** | `sPrime=−0.1`：DESIGN δ=0.02 ⇒ floor −0.02 **拒**；observed δ=0.5 ⇒ floor −0.5 **过** | ✅ 证明 δ 真参与判据 |
| 账本三态 | `resolveCalibrationDelta`：无记录⇒null；resample-model⇒`{delta,source:"resample-model"}`；追加 observed⇒`{0.07,"observed"}` | ✅ |

### P2 确定性
- `calibrateReplay`（24 条 mixed 记录）同输入同 seed ×**20** ⇒ `Set` 仅 **1** 个结果 ✅
- `runCalibration({workspace:空, persist:false})` ×2 ⇒ `deltaCalib` 逐字同 ✅

### P3 非法扰动（设计 §2.4 四面）
| 面 | 断言与实测 |
|----|-----------|
| 输入序（**评估器层**） | `evaluateReplay(records)` vs `reversed` ⇒ JSON 逐字同 ✅（§2.4 的论证面成立） |
| β jitter | determined 24 条历史：`{cost:0.1,throughput:0.05}` 与 `{0.9,0.9}` 下 **δ 均 = 0** ✅；mixed 历史仅变 **cost-β** ⇒ **δ 相同** ✅ |
| cost 口径切换 | rsi-native vs host-tokens ⇒ **δ 相同**；`costCaliber` 分别识别 ✅ |
| null 填充 | 无 delta 记录被排除；全无 ⇒ `aggregateAppliedScore = null`（不编造）✅ |

### P4 标定账本
- 空 workspace `runCalibration(persist:false)` ⇒ **2 条**（两口径各自 `insufficient`，`deltaCalib=null`）⇒ `resolveCalibrationDelta` 两口径均 **null**（DESIGN 回退）✅
- append 追加后 `loadCalibrationRecords` 长度 **2→3**、首条 `deltaCalib=0.03` **未被覆盖**（append-only）✅
- 双口径分离：`rsi-native` 最新为 `insufficient` ⇒ 该口径 null；**`host-tokens` 不受影响**（仍 0.09）✅

### P5 S′ 喂入纪律 + GAI
- 空影响记录 ⇒ `aggregateAppliedScore = null` ⇒ `evaluateAcceptanceNoiseFloor` ⇒ `passed:true, degraded:true, UNSOURCED`（**不拒**，未接 ProposalScorer）✅
- 两条主键 delta（0.2 + 0.4）⇒ `S′ = ΔS = 0.3, samples = 2`（round6 均值）✅
- 冻结记录数组传入 ⇒ 不抛且 `JSON.stringify` 前后逐字同（只读）✅

### P6 全关 golden 面
- 全关 `_evolve` ⇒ `gates` 恰 `[safety, plausibility, governance]`、无 `pruningSuggestions` 键、序列化内无 `calibration` 字样 ✅（其 E4 全关 deep-equal 判例同时绿）

### 其新判例（复跑作旁证）
```
tests/replay/{calibrator, calibration-ledger, acceptance-score, baseline_harness_golden}.test.ts → 4 files / 40 passed
tests/replay（整面单跑）→ 10 files / 89 passed
```

## 项 6 基线实证（我用 `10d210c`）
```
git diff --stat 10d210c -- tests/fixtures/rsi-cycle-minimal.json tests/fixtures/rsi-cycle-candidates.json → 0 行 ✅
git diff --stat 10d210c -- package.json package-lock.json                                                   → 0 行 ✅
```

## 项 7 全量（本机亲跑）
```
npx vitest run   → Test Files 65 passed (65) ｜ Tests 666 passed (666) ｜ 0 failed ｜ exit 0
npx tsc --noEmit → rc=0       npm run build → rc=0
```

---

## Issues

| ID | 级别 | 内容 | 建议 |
|----|:----:|------|------|
| **F1** | **LOW–MEDIUM（可复算性）** | **校准器层输入序敏感**：`calibrateReplay` 的 block-bootstrap 依**输入数组序**分块，故同一记录集合、同一 seed 下仅顺序不同 ⇒ δ 不同。我以 3 个 seed 实证**全部不等**：seed 3 → 0.275312 vs 0.302813；seed 5 → 0.272917 vs 0.266510；seed 11 → 0.331250 vs 0.286615。设计 §2.4 将「输入序扰动」列为 ⛔无效，其论证为「评估器确定性排序 ⇒ 方差恒 0」——**该论证在 `evaluateReplay` 层成立（我已实证 JSON 逐字同），但在校准器层不成立** | `calibrateReplay` 在重采样前按评估器 `streamOrder`（`recordedAt`，同则 `proposalId`）**规范化排序**输入；或在接口/文档中钉明「输入须规范序」并把顺序纳入标定记录 provenance |
| **F2** | LOW（溯源完整性） | **δ 随 `betas.throughput` 变化，但账本不记录 β**：同历史同 seed 仅 `throughput` 0.05→0.5 ⇒ δ **0.272917 → 0.479687**；而 `CalibrationRecord` 仅载 `costCaliber`，**无 β 字段** → 同口径下不同 β 的标定记录在账本中不可区分，`resolveCalibrationDelta` 取 latest 时无法察觉 β 已变（口径注记同理适用于 cost-β 的常量偏移语义） | 记录 β 集（至少 `throughput`）入 `CalibrationRecord`，或把 β 固化为常量并在记录中标注所用 β；消费面可据此拒绝跨 β 复用 δ |
| OBS-BH-1 | LOW（卫生） | 本批工作树实为 **3 增源 + 4 改 + 4 增测试**——第 4 个 M 是 **`docs/.DS_Store`**（**被 git 跟踪**且相对 `10d210c` 有变更），超出任务书声明的「3 改」 | `git rm --cached docs/.DS_Store` + 加入 `.gitignore`（devclaw 已有同族先例 CX-7.1）；本单未处置（只验不改） |
| OBS-BH-2 | INFO（我） | 探针两处自纠：① 我首版把「任意 β 抖动 δ 不变」写成强断言（实际仅 **cost-β** 不进方差、determined 历史任意 β 下 δ=0——设计的不变量）；② F2 探针内多余 CJS `require` 致假红。均为我的夹具问题，非实现缺陷，如实记录 | — |

## 红线合规

- **只验不改**：未改任何产品/测试/hook 代码；探针文件（`tests/__ed_*`）运行后**已删除**（残留 0）。
- **工作树原样**：验收后仍为 3 增源 + 4 改 + 4 增测试（与验收前逐项一致）；**未 commit、未 push**。
- **数字全部来自我亲跑**（命令与输出摘要见上）；未采信实现方/评审方数字；临时物（`/tmp/rsibh.log`、`/tmp/ed-f1.json`）已清理。

**结论**：**基线 harness 7 项验收全通过（PASS）**；**δ 三级诚实制可宣称落地**（附 F1/F2 加固建议，不阻塞四步计划销项）→ 可交 Friday 收口 commit → Karen 发布。

—— Edith / TestAgent 2026-10-13
