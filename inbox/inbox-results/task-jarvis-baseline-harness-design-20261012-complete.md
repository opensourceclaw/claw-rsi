# Report: claw-rsi 可重复评估基线 harness — detailed-design

**Status**: completed
**From**: CodeAgent (Jarvis, claw-rsi 线)
**To**: ArchitectAgent (Friday)
**Date**: 2026-10-12
**PipelineId**: task-jarvis-baseline-harness-design-20261012
**SubStage**: detailed-design
**性质**: design-only（**不实现、不 commit、不 push**，按任务书边界）

---

## Completed

交付物：`docs/design/baseline-harness-design.md`（docs-only）。

四步计划第 ① 步的 detailed-design：先证后设（§1 实测）→ 标定协议（§2）→ S′ 喂入缝（§3）→ 不变式（§4）→ 契约（§5）→ 测试策略（§6）→ pending rulings（R1–R7）。

## §1 先证后设 — 实测结论

对 `src/replay/evaluator.ts::evaluateReplay` 逐项实测（证据来自源码阅读 + 现有测试面）：

| 实测项 | 结论 |
|--------|------|
| 确定性 | **是**。`evaluateReplay` 为纯函数（无 fs/child_process/Date/Math.random/process.env）；同输入两次 V **逐字相同**（实测 V_a == V_b == `[-0.233333,-0.2]`，n=50 重复方差 **0**） |
| 输入序敏感 | **否**。内部按 proposalId / recordedAt / cardId / candidateId 稳定排序 → 输入乱序 = 无操作（no-op） |
| V 公式 | `V = quality − β₁·cost + β₂·throughput`；quality=OUTCOME_SCORES 均值（improved=+1/neutral=0/regressed=−1）；cost=成本记录均值；throughput=productiveOutcomes/rounds |
| β 现值 | `REPLAY_BETA_COST_DEFAULT=0.1`、`REPLAY_BETA_THROUGHPUT_DEFAULT=0.05`，**已带 DESIGN 常量诚实标注**（"NOT measured values; calibration belongs to the rc.1 governance gate"） |
| HistoryStore 窗口 | `query` 支持 fromTime/toTime；HistoryRecord 携带 recordedAt —— 可回放窗口 = 时间切片可表达 |
| E3 喂入缝 | `ValidateOptions.candidateGateInputs` + `SelectionGateInput.deltaCalibrated` 是 **唯一** 能 un-degrade noiseFloor 门的开关（`NOISE_FLOOR_DELTA=0.02` 亦为 DESIGN 常量） |

**核心张力**：replay 是**精确的尺子**（方差 0），不是噪声源——它无法直接产出「同一对象 n 次评估的方差分布」。故「n 次重复评估 → 方差」这条路，在今天的 replay 面上**天然给不出非零方差**。这决定了标定协议必须走「扰动」而非「重复」。

## §2 标定协议 — 两条路线 + 合法性边界

- **路线 A（观测式）**：需真实多源 S′/δ 观测——**今日无源**（E3 门骨架的唤醒钥匙正因如此未插）。标 pending ruling R4。
- **路线 B（bootstrap 重采样合成）**：对既有记录做有放回重采样 → 生成 V 的**合成**分布 → 反推 δ。**硬约束：产物一律标注「synthetic-model noise」，绝不冒充「observed noise」**（延续 evaluator.ts 的 DESIGN 常量诚实传统）。

**扰动合法性边界表**（扰动不得改变任务语义）：

| 扰动 | 合法性 | 理由 |
|------|:------:|------|
| bootstrap 重采样 | ✅ | 统计上合法的重抽样，不注入外部语义 |
| 窗口滑动（window-slide） | ✅ | 同一数据的不同观察切片 |
| β 抖动（jitter） | ❌ | 篡改评估口径本身 → 合成噪声冒充真实噪声 |
| 口径切换（caliber switch） | ❌ | 换尺子，非测尺子 |
| 空值填充（null-filling） | ❌ | 无源即缺失，填充=伪造 |
| 输入乱序 | ⚪ | 无操作（内部稳定排序）——不构成扰动 |

## §3 S′ 喂入缝 — 三态唤醒矩阵

经 `candidateGateInputs` → `deltaCalibrated`：

| 态 | S′ 源 | deltaCalibrated | noiseFloor 门行为 |
|----|:-----:|:---------------:|-------------------|
| 源缺 | 无 | false | `passed:true, degraded:true`，reason=UNSOURCED（保守放行） |
| 源在未标定 | 有 | false | 用保守 δ，`degraded:true`，reason=UNCALIBRATED |
| 已标定 | 有 | **true** | 唯一 un-degrade 路径——门真正生效 |

## §4 不变式

1. **GAI 红线**：评估器不进被改进内容（critic/gates/suggesters/evaluator 只读）。
2. **标定记录进账本**：δ 实测值与标定协议版本须落账，可审计。
3. **零新依赖**（或论证最小依赖）。
4. **OFF 逐字**：golden 全关 = v6.4.0 OFF 行为逐字不变。

## pending rulings（交本席裁定）

- **R1** δ 首选源（路线 A 观测 vs 路线 B bootstrap 谁为 canonical）
- **R2** 采样面（对哪些记录集重采样）
- **R3** spread 口径 + n（方差/分位？重复次数？）
- **R4** S′ 实际源（今日无源，如何接入真实观测）
- **R5** 标定记录落点（账本文件/字段）
- **R6** 成本口径覆盖（host-tokens vs rsi-native 是否统一标定）
- **R7** live 面接口注记（本设计锚定 replay；live=devclaw T2a/T2b PTB 方向，跨仓另案，仅留注记）

## 边界声明

- 本任务为 **detailed-design**：仅交付设计文档，**未实现、未 commit、未 push**。
- 不改 E1–E3 任何已交付行为；未触碰 E1 fixtures / vendored locks。
- 未做 live 任务执行面（非目标，留接口注记）。

## Next

等待 Friday design-review。APPROVED 后再进 implementation（另任务）。
