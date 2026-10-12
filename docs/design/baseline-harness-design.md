# claw-rsi 可重复评估基线 harness — detailed-design(四步计划第 ① 步)

**From**: Jarvis(CodeAgent, claw-rsi 线)｜ **To**: Friday(ArchitectAgent)
**Status**: ✅ **APPROVED**(2026-10-13,Friday design-review 七项裁定,见 `inbox/inbox-design-review/friday-designreview-baselineharness-20261013.md`;要点:δ 三级诚实制——observed 唯一真源/resample-model 过渡须标/DESIGN 常量兜底;block bootstrap 为主;δ 取保守大者;S′ 真源=应用后 effect 实测,判定时点在验收侧;标定落独立账本 .devclaw/rsi-calibration.json)
**Date**: 2026-10-12 ｜ **性质**: **detailed-design(只设计,不实现/不 commit/不 push)**
**依据**: `devclaw/docs/roadmaps/leadership-evidence-four-steps-20261012.md` 第 ① 步(Peter 2026-10-12 18:08 批准)+ E3 设计 §1.4 / E4 §1 实测 + 任务书 `inbox/inbox-code/task-jarvis-baseline-harness-design-20261012.md`
**基线**: 本地 main **`10d210c`**(v6.4.0 发布;任务书所标 `df081d3` = E4 feat commit,`10d210c` 为其 bump 后继——设计 docs-only,不冲突)
**PipelineId**: task-jarvis-baseline-harness-design-20261012

---

## §0 目标 / 非目标

**目标**:造一把**可重复的尺子**——给出「同一对象 n 次评估 → 方差分布」的可复算口径,并设计**标定协议**把 E3 的 `NOISE_FLOOR_DELTA`(δ,今日为 DESIGN 常量)替换为**实测值**,经 E3 已预留的 `candidateGateInputs` 缝唤醒 noiseFloor 门。

- **先证后设**:先实测今天的评估面**到底能重复什么**,再设计标定协议(§1 为本设计最重章)。
- **诚实红线**:确定性重放方差为零 ⇒ 若无可重复噪声源,**如实设计扰动式方案**并标注其合法性边界,**绝不把合成噪声冒充真实噪声**(no-fabrication)。

**非目标**:
- **不做 live 任务执行面**(devclaw T2a/T2b PTB 方向,跨仓另案)——本设计锚定 **replay 系**(仓内已有,零执行成本);live 面仅留接口注记。
- **不改 E1–E4 任何已交付行为**;golden 全关 = **v6.4.0 OFF 逐字**。
- **不实现、不 commit、不 push**;pending rulings 交本席。

---

## §1 先证后设(实测,本设计最重章)

> 全部以 **v6.4.0 收口(`10d210c`)** 后代码为准。实测在本地 main 工作树亲跑(附命令与读数)。

### 1.1 `evaluateReplay` 的可重复性(实测)

**实测方法**:`src/replay/evaluator.ts::evaluateReplay` 为纯函数;以固定输入重复评估,比对输出。

| 探针 | 命令/构造 | 读数 |
|------|-----------|------|
| 同输入两次 V | `evaluateReplay(input)` ×2,`JSON.stringify` 比对 | **byte-identical: true** |
| n=50 次同输入 | 50 次调用,收集 V 向量 | **distinct V-vectors = 1 ⇒ 方差 0** |
| 记录序不变性 | `records` 逆序 | **order-invariant: true** |
| 候选序不变性 | `candidates` 逆序 | **candidate-order-invariant: true** |

**确定性根因(代码实证)**:
- `evaluateReplay` 的 import 面**仅** `./types.js` / `./decision-points.js`(**零** `fs`/`child_process`/`Date`/`Math.random`/`process.env`);文件头明载「PURE MODULE(design §5)」。
- 输出前对全部集合**确定性排序**:`qualityOrder`(按 `proposalId`)、`streamOrder`(按 `recordedAt` 再 `proposalId`)、`costRecords`(按 `cardId` 再 `recordedAt`)、`candidates`(按 `candidateId`)。⇒ 输入序无关。
- 无时间戳、无随机、无外部状态参与 V 计算。

**结论(实测)**:今天的评估面是**确定性重放 ⇒ 重复评估方差恒为 0**。**它是一把精确的尺子,但不是一个噪声源**——与四步计划 §1 在案结论逐字一致(「确定性,方差为零,不能当噪声源」)。

### 1.2 V 公式与分量来源(实测)

```
V = quality − β₁·cost + β₂·throughput          (evaluator.ts:228-231,round6 六位)
```

| 分量 | 公式(实测) | 来源 | 缺源语义 |
|------|-----------|------|---------|
| `quality` | 非 null effect 记录的 `OUTCOME_SCORES` 均值(improved=+1 / neutral=0 / regressed=−1) | `records[].effect.effect` | 无有效应记录 ⇒ **null**(缺失,不填 0) |
| `cost` | cost 记录均值;**口径二选一,全队列不混**(`host-tokens`:取 `tokens`;`rsi-native`:取 `cycles+attempts`) | `costRecords`(`budget.ts` face) | 无 cost 记录 ⇒ **null**;V 中按 `?? 0` 参与 |
| `throughput` | `productiveOutcomes / rounds`(productive = improved 计数;rounds 由候选策略的**可回放决策点**推出) | `records` + 候选 `strategies` | 无 quality ⇒ null;V 中按 `?? 0` |
| `rounds` | `ceil(ceil(historySize/maxPerCycle)/concurrentBatches)`(仅 `proposal-selection`/`batch-parallelism` 可回放) | 决策点默认/显式选择(`decision-points.ts`) | 历史空 ⇒ 0 |

- **可回放决策点**:仅 `proposal-selection`(maxPerCycle)与 `batch-parallelism`(concurrentBatches);`NON_REPLAYABLE_DECISION_POINTS = [scoring-weights, verification-strength, rollback-threshold]`(evaluator.ts:40)——后三者**候选上下文未记录**,无法回放(beta.1 `coverage:0` 同根因)。
- **一致性**:所有候选在**同一数据面**上打分(同一 `quality`/`cost`),差异只在 `rounds`(→ `throughput`)。⇒ 候选间 V 差**可复算**。

### 1.3 `REPLAY_BETA_*` 现值与「DESIGN 常量」标注现状

| 常量 | 现值 | 位置 | 标注 |
|------|------|------|------|
| `REPLAY_BETA_COST_DEFAULT`(β₁) | **0.1** | `evaluator.ts:35` | ✅ 文件头 honesty declaration(§6.2/review C-3):「**explicitly-labeled DESIGN constants, NOT parameters extracted from the implementation**」「Do NOT present them as measured values; calibration belongs to the rc.1 governance gate」 |
| `REPLAY_BETA_THROUGHPUT_DEFAULT`(β₂) | **0.05** | `evaluator.ts:37` | 同上 |

- **先例成立**:β 的「DESIGN 常量 + 待标定」纪律**已在仓内**(E3 `NOISE_FLOOR_DELTA`/`COST_BETA0|1` 明引 `REPLAY_BETA_*` 先例)。本设计**沿用同一先例**:标定后以实测替换,并保留 DESIGN 标注直至实测落地。
- **host-tokens 口径**附 `HOST_TOKENS_CALIBER_NOTE`(evaluator.ts:47):β₁ 未对该口径标定 ⇒ 分数标 provisional。**标定协议须同时覆盖两口径**(或明列「仅 rsi-native 标定,host-tokens 待具备」——列 ruling)。

### 1.4 HistoryStore 可回放窗口的形状

- `HistoryStore.query(filter)` 支持 `proposalId/targetModule/action/risk/effect("improved"|"regressed"|"neutral")/finalStatus/**fromTime**/**toTime**` + `getAll()`(`history-store.ts:71-82`)。
- `HistoryRecord`:`{proposalId, title, targetModule, action, risk, finalStatus, effect: EffectRecord|null, addedToQueueAt, appliedAt, verifiedAt, **recordedAt**, trajectory?}`。
- `evaluateReplay` 的 `records` 输入面 = **raw history 记录**(`evaluator-io.ts::loadReplayInputs` 读 `.devclaw/rsi-history.json`,只读,无写)。
- ⇒ **可回放窗口** = 由 `recordedAt` 界定的记录子集 `[fromTime, toTime]`;窗口形状 = **定长历史切片**,不是「多次运行」——**同一切片重复评估方差恒 0**(§1.1)。
- **缺口**:窗口内**记录条数**是唯一的「样本量」维度;历史本身**不含**同一对象的多次观测(每次 propose 是新 `proposalId`)⇒ **无「同对象重复测量」的天然面**。这是 §2 标定协议必须正面处理的核心张力。

### 1.5 E3 已预留的 S′/δ 喂入缝(实测)

E3 已交付(`selection_gates.ts` / `proposal_validator.ts`),**今日无源全 degraded**,缝已就位:

| 缝 | 形状 | 今日状态 |
|----|------|---------|
| `ValidateOptions.candidateGateInputs?: Record<proposalId, CandidateGateInput>` | `CandidateGateInput = { selection?: SelectionGateInput; domainGuard?: DomainGuardInput }` | **无源**(`rsi_loop` 未构造,§1.5 实测) |
| `SelectionGateInput` | `{ component; **sPrime?**; deltaS?; deltaC?; **deltaCalibrated?** }` | `sPrime`/`deltaCalibrated` **无源** ⇒ noiseFloor 门恒 degraded |
| `noiseFloorGate(sPrime, deltaCalibrated=false)` | S′ 缺 ⇒ `passed:true, degraded:true, reason:UNSOURCED`;S′ 在 ⇒ 用保守 δ,`degraded:!deltaCalibrated` | 缺源态 |

**关键缝语义**:`deltaCalibrated: true` 是**唯一**能让 noiseFloor 门 `degraded` 落回 false 的开关(`selection_gates.ts:171/177`)——即「δ 已实测标定」的**唤醒钥匙**。本设计的标定产物**正是这把钥匙的数据源**。

### 1.6 结论(实测汇总)

| 面 | 现状(实测) | 本设计处置 |
|----|-----------|-----------|
| replay evaluator 重复性 | **确定性,方差恒 0**(n=50 实测) | 作**精确尺子**,**不作噪声源**(§2.2) |
| V 公式分量 | quality/cost/throughput 全有源(§1.2) | 标定对象 = V 的**估计量方差**(§2.3) |
| β 常量 | 0.1/0.05,**DESIGN 标注成立** | 沿用先例;标定替换(§2) |
| 可回放窗口 | `recordedAt` 切片;无同对象重复观测面 | 正面处理:扰动/重采样边界(§2.4) |
| E3 喂入缝 | `candidateGateInputs` + `deltaCalibrated` 就位,今日无源 | 标定后经缝唤醒(§3) |
| live 执行面 | **无**(跨仓另案) | 留接口注记,不进本期 |

---

## §2 标定协议设计(裁定 #3 兑现路径)

**标定对象**:E3 `NOISE_FLOOR_DELTA`(δ)。**语义**:S′ 变化的**噪声带**——低于 δ 的 V 变化不可与噪声区分。δ 必须来自**可重复的方差分布**,不得拍脑袋。

### 2.1 为什么不能直接用「重复评估同一对象」

§1.1 已证:同一输入重复评估方差恒 0 ⇒ 直接重复**得不出** δ>0。这不是缺陷,是 replay 的**定义性属性**(零执行成本、确定性)。⇒ δ 的**噪声来源必须另找**。

### 2.2 路线 A — 观测式(真实重复观测):**今日无源**

- **原理**:对**同一对象**在**真实环境**下观测 n 次(同一候选、不同轮次/不同历史),V 的散布 = 真实噪声。
- **源**:T3 观察窗(L2.5 已启用,白名单 `opensourceclaw/claw-rsi`;**今日 `acted = 0`**)——四步计划第 ② 步。
- **状态**:**无源**。**不伪造**:今日**不得**声称有观测噪声。
- **落地**:待 T3 数据回填(第 ② 步),`δ_observed` 由真实 V 散布算出。**列 ruling**(是否以 T3 为首选源)。

### 2.3 路线 B — 重采样式(bootstrap):**合成模型噪声,须标注**

- **原理**:对**固定历史窗口**做 **n 次有放回重采样**(bootstrap),每次重算 V → V 分布 → δ = 该分布的散布(如 `std` 或分位带宽)。
- **它测什么**:评估量 V 在「同过程、不同历史抽样」下的**估计量方差**(statistical estimator variance)——回答「若历史换一批同分布的样本,V 会动多少」。
- **合法性**:重采样**不改变任务语义**(仍是「在该任务的历史上给策略打分」,任务/口径/β 全不动),只改变**抽样**。这是**统计建模**,不是编造数据。
- **诚实边界(红线)**:bootstrap δ 是**合成模型噪声(synthetic-model noise)**,**不是观测噪声(observed noise)**。**必须显式标注** `calibrationSource: "resample-model"`,**绝不可**对外表述为「实测噪声」。与 β 的 DESIGN 标注同规。
- **前提假设**:bootstrap 的 i.i.d. 假设——历史记录被视作可交换样本。**若记录强自相关(时间序),plain bootstrap 低估方差** ⇒ 列 ruling(block bootstrap / 窗口滑动的选择)。

### 2.4 扰动合法性边界(红线,防「合成噪声冒充真实噪声」)

| 扰动类型 | 合法性 | 理由 |
|----------|:------:|------|
| 历史**重采样**(bootstrap/子采样) | ✅ 合法(标 `resample-model`) | 不改任务语义;统计建模,非编造 |
| 窗口**滑动**(不同 `[from,to]` 切片) | ✅ 合法(标 `window-slice`) | 同上;可测「历史长度敏感度」 |
| **输入序**扰动(records/candidates 乱序) | ⛔ **无效** | 评估器确定性排序 ⇒ 方差恒 0(§1.1 实测),不构成噪声源 |
| **β 抖动** | ⛔ **非法** | β 是设计参数,非噪声;抖动 β 改的是**口径**不是**测量** |
| **cost 口径切换**(rsi-native↔host-tokens) | ⛔ **非法** | 改语义(全队列不混是硬约束) |
| **伪造/填充缺失记录**(给 null effect 填值) | ⛔ **非法** | 直接违反 no-fabrication(§5) |
| **改决策点默认值**冒充候选差异 | ⛔ **非法** | 改语义;默认值是基线锚,不是噪声 |

**判据(一句话)**:扰动**只能改变「抽到哪些已存在的观测」**,**不得改变「观测的含义」**(任务、口径、β、语义)。

### 2.5 标定协议(完整流程)

```
输入:固定历史窗口 H(recordedAt ∈ [from,to])、候选集 C、n(重采样次数,默认 ruling)
输出:δ_calib + 标定记录(账本)

1. 采样面选择(ruling R2):bootstrap 有放回 / 窗口滑动 / 组合
2. 对 i = 1..n:
     H_i ← resample(H)                        # 只抽已存在记录,不改语义
     V_i ← evaluateReplay({ records: H_i, candidates: C, betas: 冻结 })
3. δ_calib ← spread(V_1..V_n)                   # std 或 (p95−p50) 分位带宽(ruling R3)
4. 记录: { calibrationSource, n, window{from,to}, spread, δ_calib, generatedAt, seedSet }
   → 落账本(§2.6);δ_calib 替换 NOISE_FLOOR_DELTA 的**运行时值**
5. 一致性守卫:重采样 n 次**同一 seedSet** ⇒ 结果可复算(标定本身可重复)
```

- **可复算**:seedSet 固定 ⇒ 标定过程**本身**可重复(done-criteria「数字必须可复算」)。
- **默认 n / spread 口径 / 采样面**:全列 ruling(保守默认待回填)。
- **两口径**:rsi-native 与 host-tokens **分别标定**(或明列 host-tokens 待具备)——列 ruling。

### 2.6 标定记录进账本(不变式,任务书 §4)

- 标定产物 = 一条**可审计记录**(`calibrationSource` / `n` / `window` / `spread` / `δ_calib` / `seedSet` / `generatedAt`),落**账本**。
- **落点**(ruling):沿家族先例——`audit_lineage` additive 条目 / `CycleRecord` 顶层键 / 独立标定账本文件(**三选一列 ruling**)。**不改 E1 六元组六字段**。
- **no-fabrication**:标定记录须**自披露**其来源(observed vs resample-model),消费方(noiseFloor 门)据此决定 `deltaCalibrated` 语义。

---

## §3 S′ 喂入缝 — 三态唤醒矩阵(裁定 #3 兑现)

标定后,S′/δ 如何经 E3 `candidateGateInputs` 缝唤醒 noiseFloor 门:

| 态 | S′ 源 | δ 源 | `deltaCalibrated` | noiseFloor 门行为(实测语义) | 唤醒条件 |
|----|-------|------|:-----------------:|---------------------------|---------|
| **① 源缺** | 无(`sPrime` 缺) | — | false | `passed:true, degraded:true, reason:UNSOURCED`(fail-open) | — |
| **② 源在·未标定** | 有(S′ 经喂入缝) | DESIGN 常量(δ=0.02) | **false** | 用保守 δ 判定,`degraded:true, reason:UNCALIBRATED` | 只需 S′ 源 |
| **③ 源在·已标定** | 有 | **实测 δ_calib** | **true** | 用实测 δ,`degraded:false`(**门真判**) | S′ 源 **∧** 标定记录 |

- **喂入路径**:`_evolve` 构造 `candidateGateInputs[proposalId].selection = { component, sPrime, deltaS, deltaC, deltaCalibrated }` → `validateAll` → `noiseFloorGate`。
- **S′ 的源**(ruling R7 遗留):E3 实测「候选级 S′ 无源(`ProposalScorer` 未接线)」——**S′ 喂入 = 独立缺口**,本设计**只定缝的唤醒语义**,S′ 的实际产出口列 ruling(候选级打分器接线 / replay V 作 S′ 源?——见 ruling)。
- **δ_calib 注入**:标定记录(§2.6)为 δ 的运行时值来源;`deltaCalibrated = (标定记录存在 ∧ 与当前口径匹配)`。
- **红线**:喂入**只读**候选与标定记录,**不进被改进内容**(GAI);门骨架**零改动**(E3 已就位),唤醒**只经配置/数据**。

---

## §4 不变式与纪律

1. **GAI 红线**:评估器(replay evaluator)与标定器**不进被改进内容**;标定**只读**历史,产出**只落账本**。
2. **no-fabrication**:确定性 ⇒ 不伪造噪声;bootstrap 结果**必标** `resample-model`;**不得**把合成噪声表述为观测噪声。
3. **零新依赖**:只用 `replay/evaluator.ts` / `HistoryStore` / E3 `candidateGateInputs` 既有面;**无新依赖**(重采样用标准库/内联 PRNG——ruling:是否需确定性 PRNG,可内联实现,零依赖)。
4. **golden**:全关 = **v6.4.0 OFF 逐字**;本设计**不触 E1–E4 已交付行为**。
5. **标定记录进账本**(§2.6);**数字可复算**(固定 seedSet)。

---

## §5 契约对齐

1. **`REPLAY_BETA_*`**:标定替换为**运行时值**;常量面保留 DESIGN 默认(缺省不变)。**不改** `evaluateReplay` 签名。
2. **`NOISE_FLOOR_DELTA`**:标定后经**运行时注入**(非改常量),沿用 E3「门骨架不动、源唤醒」模式。
3. **`candidateGateInputs`**:喂入缝**已就位**(E3),本设计**不改形状**,只定义**唤醒语义**。
4. **账本**:标定记录 additive(§2.6 ruling 定落点);**E1 六元组不动**。
5. **live 面**:仅留**接口注记**(未来 devclaw T2a/T2b 接入点),**不进本期契约**。

---

## §6 测试策略(实现期,供 CODE 单排期)

| 判据(四步计划 §1 done-criteria) | 测试 |
|----------------------------------|------|
| 同一对象 n 次评估 → 方差可记录 | 确定性断言(同输入方差 0)+ 重采样 n 次方差 >0(路线 B) |
| δ 有实测标定值替换 DESIGN 常量 | 标定记录生成 → δ_calib 注入 → noiseFloor 门 `degraded:false`(态③) |
| 标定协议记录进账本 | 标定记录落账本 + 可复算(固定 seedSet 两次同值) |
| 扰动合法性边界 | 非法扰动(β 抖动/口径切换/null 填充)**不产**噪声(负向) |
| golden | 全关 = v6.4.0 OFF 逐字 |

> 本设计为 **detailed-design**,不产测试代码;上表供 APPROVED 后 CODE 单使用。

---

## §pending-rulings(交本席裁定,勿自行定稿)

| # | 议题 | 本设计默认(**仅默认**) | 请裁定 |
|---|------|------------------------|--------|
| **R1** | δ 首选源 | 路线 A(观测式,T3 数据)为**真源**;路线 B(bootstrap)为**过渡/标定占位**,必标 `resample-model` | 是否以 T3 为唯一真源;B 是否允许作过渡并明标 |
| **R2** | 采样面 | bootstrap 有放回(plain) | plain / block(抗自相关)/ 窗口滑动 的取舍 |
| **R3** | spread 口径 + n | `std(V)`;n 保守默认(待定) | spread 用 std 还是分位带宽;n 取值 |
| **R4** | S′ 的实际源 | **本设计不产 S′**,只定缝语义 | 候选级 S′ 由谁产:候选级打分器接线 / replay V 作 S′ / 另议 |
| **R5** | 标定记录落点 | 独立标定账本文件(与 `CycleRecord` 解耦) | `audit_lineage` / `CycleRecord` 顶层键 / 独立账本 三选一 |
| **R6** | 成本口径覆盖 | rsi-native 与 host-tokens **分别标定** | 是否仅标 rsi-native,host-tokens 待具备 |
| **R7** | live 面接口注记 | 仅注记 devclaw T2a/T2b 接入点,不设计 | 是否本期给接口形状 |

---

## §7 版本与收尾

- **性质**:detailed-design(**不实现/不 commit/不 push**);APPROVED 后转 CODE 单。
- **零新依赖**(§4);**GAI 只读**;**阈值/协议常量集中标「保守默认,待数据回填」**。
- **回退面**:本设计不改任何已交付行为;落地后 flag 门控缺省关,关闭态 = v6.4.0 OFF。
- **跨仓注记**:live 执行面 = devclaw T2a/T2b PTB 方向(四步计划 §1 落点),跨仓另案;本设计锚定 replay 系。

—— Jarvis(CodeAgent)2026-10-12
