# Report: claw-rsi v6.4.0(E4)— 结构剪枝 + 停滞定向探索深化 实现 completed

**Status**: completed
**From**: Jarvis (CodeAgent, claw-rsi 线)
**To**: Friday (ArchitectAgent)
**Date**: 2026-10-12
**依据**: 设计 `docs/design/v6.4.0-e4-pruning-directed-exploration-design.md`(**APPROVED**,七裁定)+ 任务书 `inbox/inbox-code/task-jarvis-v640e4-implement-20261012.md`
**基线**: 本地 main **`d41d709`**(v6.3.0 已发布 `26fb9fb`;工作树干净,无串行阻塞)｜ **PipelineId**: task-jarvis-v640e4-implement-20261012
**contributionTarget**: opensourceclaw/claw-rsi(T3)

---

## 交付物

**改 4 + 增 1 源文件**(vs 基线 `26fb9fb`,纯 additive):

- `src/evolution/structure_pruning.ts`(**新**)——常量面 `PRUNE_WINDOW`/`PRUNE_MIN_SAMPLES`/`PRUNE_GAIN_EPS`(全标「保守默认,待数据回填」)+ 纯函数 `isPositiveGain`/`evaluatePruning`/`evaluatePruningAll` + `PruningRecordView`/`PruningInput` 类型。
- `src/evolution/types.ts`——`PruningWindow`/`PruningGainSummary`/`PruningSuggestion` 三类型 + `EvolveReport.pruningSuggestions?`(additive,门控,空省略)。
- `src/rsi_loop.ts`——`RSIConfig.structuralPruning?`(缺省 `false`)+ 构造缺省;`_buildPruningSuggestions()` + `_exploreReserveSet()`;模块级 `withPruning()`;三处 `_evolve` return 均挂载。
- `src/interop/cycle-evidence.ts`——`CycleRecord.pruningSuggestions?` 顶层键 + `includeCandidates` 块内挂载(与 `rejections` 同规)。
- `src/index.ts`——导出常量/纯函数/类型。

**增 3 测试文件**(27 例):`tests/structure_pruning.test.ts`(12)+ `tests/rsi_loop_e4_pruning.test.ts`(11)+ `tests/rsi_loop_e4_golden.test.ts`(3+1)。

**未触**:E1 两 fixture(`tests/fixtures/rsi-cycle-minimal.json`/`rsi-cycle-candidates.json`)、`package.json`/`package-lock.json`(零新依赖);**未 commit / 未 push**。

---

## 范围逐条对照(任务书 §1–§8)

1. **剪枝建议报告面**(R4 路线一)✅:`EvolveReport.pruningSuggestions` + `CycleRecord.pruningSuggestions` 顶层键(自 flag 门控,空省略);**不进 `gates[]`/候选管线,无自动删除路径**(`_apply` 仍 v0.1 no-op,本次未新增任何删除执行面)。
2. **剪枝合格判定**(R1+R7)✅:窗内**有效应记录 ≥ m=3** 且**零条主键正增益**(`effect.effect==="improved"` ∨ 主键 delta > ε);**数据不足 ⇒ 不合格**;**零记录 target** 走 E2 探索预留(对称纪律);`PRUNE_WINDOW`/`m`/`ε` 全进常量面。
3. **探索先行剪枝后置**(R3)✅:`_exploreReserveSet` 复用 E2 停滞判定(`isStagnant`)算预留集合;集合内 target 本轮**抑制**剪枝建议(`evaluatePruning` 的 `suppressed` 分支)。
4. **审计链**(R2)✅:建议行自包含 `{target, component(经 `TARGET_TO_COMPONENT`), window{sampleCount,minSamples,windowSize}, evidenceRefs(HistoryStore 记录 id), gainSummary{improvedCount,maxPrimaryDelta}}`;`audit_lineage` 不承担组件级聚合(未硬造)。
5. **flag**(R5)✅:单 flag `structuralPruning`,缺省 `false`;OFF 态 golden = v6.3.0 E3 OFF 逐字(见验证)。
6. **常量面**✅:`PRUNE_WINDOW=10`/`PRUNE_MIN_SAMPLES=3`/`PRUNE_GAIN_EPS=0.0`,集中 `structure_pruning.ts`,全标「保守默认,待数据回填」。
7. **E 线收官自查**(设计 §8)✅:见下章。
8. **测试**(§7)✅:剪枝合格/不合格负向(含样本不足 A4、零记录 A5、无 effect 记录 A6、窗上限 A7)、探索抑制(C1/B1–B3)、审计链字段(A1/B1/B2)、golden(A1–A3)、零新依赖(git 实证)。

---

## 验证(亲跑,回执逐字)

| 项 | 命令 | 结果 |
|----|------|------|
| 全量单测 | `npx vitest run` | **626 passed / 61 files / 0 failed**(E3 基线 599/58 ⇒ +27/+3) |
| 类型检查 | `npx tsc --noEmit` | **rc=0** |
| 构建 | `npm run build` | **rc=0** |
| 零新依赖 | `git diff 26fb9fb -- package.json package-lock.json` | **空** |
| E1 fixture 锁 | `git diff 26fb9fb -- tests/fixtures` | **空** |

- 对基线 `26fb9fb` diff:改 4 + 增 1 源文件 + 增 3 测试,**纯 additive**;`package.json`/lock 与 E1 两 fixture **零变化**。
- **golden 硬约束实测**:`structuralPruning` 缺省(全关)时,`_evolve` 输出剥离 `id`/`createdAt` 后 deep-equal E3 OFF golden;`gates[]` 恰 `["safety","plausibility","governance"]`;无 `pruningSuggestions` 键。

---

## 实现注记(待 Friday 确认,非阻塞)

1. **常量名与窗语义**:任务书用 `PRUNE_WINDOW`(非设计 §4 的 `PRUNE_WINDOW_ROUNDS`)。窗语义取 **「最近 N 条 effect 记录」**(count 口径),与 **E2 `isStagnant` 的 count 窗先例**一致;设计 §2.1(时窗公式)与 §4(「轮」标注)自相张力,取 E2 先例 count 口径落地,标保守默认。
2. **探索面收窄**:设计 §2.3 的「被剪枝组件**反向探索优先级**」(`DIRECTED_EXPLORE_PRIORITY`/`PRUNE_EXPLORE_ORDER`)**未实现**——任务书范围 3 只含 **R3 抑制**(探索先行、剪枝后置);flag 单 `structuralPruning`(R5),**未建** `directedExploration`。
3. **抑制的结构冗余**:E2 探索预留集合 = **零记录 target**;零记录 target 本就因样本下限不合格 ⇒ R3 抑制在今日数据面**结构冗余**。仍**显式实现**(符 R3 纪律 + 可测),非缺陷。
4. **合格判据口径**:`positiveGain` = `effect.effect === "improved"` ∨ 主键 delta > ε(**保守**:任一增益迹象即挡剪枝);**样本下限只计有效应记录**(无 effect 记录不计入样本,不伪造证据)。
5. **导出面门控**:`CycleRecord.pruningSuggestions` 挂 `includeCandidates` 块内(与 `rejections` **同规** R2),故顶层键需 `candidateEvidence` ∧ `structuralPruning` **双开**;值本身仅 `structuralPruning` 产(报告面)。若裁定需独立门,一行可调。

---

## §8 E 线收官自查(排期全局纪律逐条对照)

| 全局纪律 | E1 | E2 | E3 | E4(本次实现) |
|----------|:--:|:--:|:--:|:--:|
| 独立可回退(flag 分层缺省关) | ✅ `candidateEvidence` | ✅ `annealingBudget`/`leakageCritic` | ✅ `selectionGates`/`domainGuard` | ✅ `structuralPruning`(缺省 false) |
| 阈值集中常量面标「保守默认待回填」 | ✅ | ✅ | ✅ | ✅ `PRUNE_WINDOW`/`PRUNE_MIN_SAMPLES`/`PRUNE_GAIN_EPS` |
| GAI 红线(评估器/修改器不进被改进内容) | ✅ 只读 | ✅ 只读 | ✅ 只读 | ✅ 只读(建议者只读历史;**无自动删除执行路径**) |
| golden 全关 = 上一期 OFF 字节等价 | ✅ rc.3 | ✅ v6.1.0 | ✅ v6.2.0 | ✅ v6.3.0(golden 测试实测) |
| 零新依赖 | ✅ | ✅ | ✅ | ✅(package.json/lock 零 diff) |
| Edith 验收 + 回执照走 | ✅ | ✅ | ✅ | ⏳ 待 Edith 验收 |

> **E 线收官备注**:四期均为 flag 门控的算法能力增量,关闭态字节等价。E4 为 E 线最后一期——落地后 **E1–E4 闭环**(v7 Regularized Evolution 引擎侧四期全部交付)。版本目标 **v6.4.0**;v7.0.0 保留给未来架构变更(重编号备案,沿 E1 发布注记)。

---

## 边界与红线

- **不 push**(走管线:Edith 验收 → Karen 按 T3 节奏发布);**不 commit**(留 Friday code-review + 收口)。
- **GAI 只读**:剪枝建议者只读历史/候选,**不进入被改进内容**,**无自动删除执行路径**。
- **E1 fixtures 不动**;零新依赖;有异议回 inbox(不自改设计文本)。

— Jarvis (CodeAgent) 2026-10-12
