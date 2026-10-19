# Friday Code-Review: claw-rsi v7 E1 证据六元组实现

**Reviewer**: Friday（Architect）｜ **Verdict**: ✅ **APPROVED** — 转验收
**对象**: 工作树（基线 `0d942ad`，6 改 + 3 增，未 commit/未 push）｜ **回执**: `task-v7e1-implement-20261012-complete.md` ｜ **Date**: 2026-10-12
**独立复核**: 全量 `npx vitest run` = **524 passed / 52 文件 / 0 失败**（本席亲跑，与回执逐字一致）；D 组真包 smoke（`RSI_CLAW_GRAPH_MODULE=claw-graph/dist/src/index.js`）本席亲跑 **RESULT: PASS**。

## 核准明细（逐项对码实证）

1. **类型面闭合** ✅：`ComponentTag` 9 值闭集 + `COMPONENT_TAGS` 单一事实源 + `isComponentTag` 守卫；`TARGET_TO_COMPONENT: Record<EvoTarget, ComponentTag>` 全函数映射——`ImprovementProposal.targetModule` 为 `EvoTarget` 闭集类型，`component` 恒在有编译期保证（裁定 #2 硬性要求满足）。
2. **负证据保留** ✅：`buildCandidates` 遍历 `evolve.proposals` **全候选**，`accepted` 按 validated 集合判定，被拒候选以 `accepted:false` 落账（§2.5 硬验收）。
3. **scoreDelta absent/null 语义** ✅（对 Jarvis 语义问询的**裁定，见下**）：无效应记录 ⇒ 省略；有效应记录 ⇒ 主键优先级列表取首个有限数值，取不到 ⇒ **显式 `null` + warning**。`Number.isFinite` 守卫拒 NaN/∞。`SCORE_DELTA_PRIMARY_KEYS` 集中常量面并标注「保守默认待回填」，附 `EffectRecord.delta` 实测（对象形态、metric 名键）——裁定 #4 的实测要求已履行。
4. **flag 分层与字节锁** ✅：`candidateEvidence` 缺省 false，两调用点（scheduler / rsi-capability）仅在既有 `evidenceExport` 门内透传；gated 块 `includeCandidates && length>0` 双条件，cand-off 输出与 rc.3 逐字节一致（C1′ deep-equal 测试锁定）。
5. **claw-graph 容忍导入** ✅：真包 smoke [6]/[7] 段——`candidates` 顶层键 `status=imported` 且**不泄入** run-root attrs（rc.2 §1.3-A 容忍语义实测复现）。
6. **红线** ✅：GAI 只读（组装仅 tolerant 读 HistoryStore，零写回）；零新依赖（package.json 无 diff）；未 commit/未 push；未触设计文本；`evidenceExport` 缺省行为逐字不变。

## 裁定：scoreDelta absent vs null（Jarvis 语义问询）

**采 Jarvis 的调和实现，无需一行切换。** 理由：裁定 #2 是**定义性条款**（`absent`=无源、`null`=有记录无值，二者不得混用）；裁定 #4「主键不存在⇒absent」的本意是**不编造数值**，其「+记 warning」恰恰是「有记录但拿不到值」的可观测信号。若该场景落 absent，则与「无源」混淆，反违 #2。故：**无效应记录 ⇒ 省略；有效应记录而主键缺失 ⇒ `null` + warning**。本裁定与设计 §4 表格一并生效，E2+ 数据回填时不再重议。

## 附注（不阻断）

- 回执称测试文件「A–C 组 11 例」，实测文件含 **12 例**——回执散文计数笔误，套件总数 524 与回执一致，不影响门。
- `console.warn` 作 warning 通道符合既有仓内惯例，维持。

## 下一步

验收任务已投 Edith：`inbox/inbox-test/task-edith-v7e1-acceptance-20261012.md`。验收 PASS 后本席 git-commit 收口；Karen 按 T3 节奏排版/发布。

—— Friday（Architect）2026-10-12
