# Report: claw-rsi v5.6.0 Acceptance — APPROVED

**Status**: passed / APPROVED
**From**: Edith (TestAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-08
**PipelineId**: pipeline-clawrsi-v560
**Project**: claw-rsi
**Repo**: ~/workspace/osprojects/claw-rsi（功能基线 a04c3f9 确认：HEAD 0dbb63b 相对 a04c3f9 仅 inbox 文档 3 文件，无代码差异）
**SubStage**: test-acceptance
**RequiresGate**: build-gate（vitest 319/319 + 专项跑测全绿）
**注**: 按任务书"回执投 inbox/inbox-test/"执行时落 inbox-results/（TestAgent 发件箱，协议 v3.5 统一目录）；文件名沿用 acceptance-v560-result 语义

---

## 验收结论

**APPROVED** — 10 项验收逐条独立验证全部通过（测试断言审计 + 源码核实 + 独立复跑），无 FAIL、无实现偏差。返工项零。可转 Friday → Peter 审批 → Karen 发布链（push/tag/bump 由发布链执行）。

## 验收项逐条结果

### 1. Gate 4 回归门 ✅（tests/verifier.test.ts，10/10 通过）
- high risk + accompaniedTests 空 → **拒**，reason 明确 "High-risk proposal must be accompanied by regression tests"，details `{gate:"regression"}`（测试 L69-74）
- high risk + touchedBehaviors 空 + 无测试 → **拒**（免检洞验证：zero-touch declaration 不豁免，L76-80）
- high risk + touchedBehaviors 空 + 有测试 → 放行（测试证据成立，L82-85）
- medium/low 无声明内容 → 放行（L87-90）
- auto-approve（config 域白名单）不能绕过 Gate 4：gate order 先回归门后 auto-approve（L92-109）

### 2. 缺失声明运行时防御 ✅（verifier.test.ts L111-140）
- JSON 直灌（`as unknown as ImprovementProposal` 绕过类型必填）缺 regressionDeclaration：
  - high risk → 拒，details `{gate:"regression"}` + reason 含 "missing regressionDeclaration"
  - low risk → **放行 + console.warn**（spy 断言 warn 含 "missing regressionDeclaration"）——降级不异常

### 3. 二维效果判定 ✅（tests/effect-tracker.test.ts，22/22 通过）
- precisionFace 完整存储（第三参 FACE_HIGH_TESTED 等；未提供时省略 = 单维 fallback）
- 窗口内反向恶化：`regressedWithinWindow=true` + effect 覆写 regressed + `windowScan{dimension,delta}` 审计（维度="mem"、delta=-0.1 断言）
- **吸收态**：once flagged 后再次更坏快照不重写、windowScan 保持首次命中（idempotent 测试 L176-193）
- 守卫：7 天窗口外跳过 / 无 beforeMetrics 跳过 / legacy 无 precisionFace 保守全维扫描 / regressionWindowDays 构造参数生效

### 4. 误报已知限制 ✅（effect-tracker.test.ts "known-limitation false positive" 段）
- 场景在案：p1 改进 health，后续**无关维度 coverage 波动 -22%**（相对 p1.before）→ 保守全维策略标记窗口回归——注释明确"已知限制（裁决 #3 附条件 b）"；windowScan{dimension:"coverage", delta:-0.2} 使误报**可追溯**

### 5. 错误模式卡链路 ✅（tests/error-pattern-sink.test.ts + analyzer.test.ts，22/22 通过）
- sink match→hit：`sink.match(symptom,3)` 命中 → `recordErrorPatternHit(cardId,{avoided:false})`（复发观察非避错）；miss → `store`（provenance.source="rsi:analyze"，字段逐项断言）
- **每卡独立 try/catch**（rsi_loop.ts `_emitErrorPatternCards` for 循环内 catch）：match/store 抛错 → `console.warn("[rsi] error-pattern sink failed: ...")` → 主环 `success:true, stageFailed:null` 不阻塞
- **周期上限 3 张**：`MAX_CARDS_PER_CYCLE=3`，extractErrorPatterns 按候选序 break（5 findings → 3 张测试）
- 无 critical findings → 零产出；_emitErrorPatternCards 直接暴露可注入任意 report
- NODE_ENV=test 默认直连 sink **惰性守卫**（真实 runCycle 集成测试不污染共享 workspace——见验收项 9 实测）

### 6. claw-mem 类型对齐双锁 ✅
- **枚举同构实测**：rsi 侧 `RootCauseCategoryLiteral` 四枚举（skill-defect/state-defect/invocation-timing/transition-judgment）⊆ claw-mem dist .d.ts `RootCauseCategory`（node_modules 实测包含全部四值）
- **Draft 同构**：rsi `ErrorPatternCardDraft`（errorSignature{trigger,symptom}/rootCauseCategory/resolution/verification?）↔ claw-mem `ErrorPatternCardInput`（同字段 + cardId?/provenance）；provenance 由适配层（MemoryManagerSink.store）填 source:"rsi:analyze"（注释"防漂移锚"）
- **委托测试在案**（error-pattern-sink.test.ts）：CardStoreLike 形状按 claw-mem dist d.ts 方法签名声明；store 传参逐字段断言 + recordHit 委托 avoided:false

### 7. reflect ✅（tests/reflect-stage.test.ts 14/14 + sink 测试 T4 段）
- **只读**：distill = 纯读 + 纯计算（history.getAll/effects.getHistory）；测试断言 "distill is read-only — history and effects record counts unchanged"
- **takeBuffer 取走即清**：第二次调用空（L187-194）
- **失败路径产诊断草稿喂 analyze（D2 单一出口）**：_reflectBuffer filter kind="failure-diagnosis" → extractErrorPatterns extraSignals → _emitErrorPatternCards 出卡；reflect 不直接出卡；测试 "stores a diagnosis card when reflect distills a failure"（symptom 含"窗口回归"，分类保守 transition-judgment）
- **缺省 null 退化安全**：`_reflectStage = options?.reflectStage ?? null` + `this._reflectStage?.distill() ?? []`（rsi_loop.ts L147/L171）
- 其余：终态记录（applied/rejected）才蒸馏、非终态不蒸馏、maxDrafts 默认 3 最近优先、历史缺 effect 从 effects store 补、idempotent、discriminated kinds

### 8. METRIC_CARD_MAP（裁决 #4 硬性项）✅（analyzer.test.ts）
- 导出常量可配置：toEqual 锁定默认 `{healthScore:state-defect, coverageScore:skill-defect, performanceScore:skill-defect}`；**覆盖生效测试**（healthScore→skill-defect → extractErrorPatterns 输出 skill-defect）→ **restore 回默认**
- **逐项启发式注释在场**（analyzer.ts L75-84：health→状态漂移非技能缺口 / coverage→测试技能缺口 / performance→实现调优技能缺口 / 未知→transition-judgment 保守归迁移不武断）
- 未知 metric → transition-judgment 默认测试 + 短 resolution 补齐 ≥20 字符（claw-mem 门槛，不静默丢卡）

### 9. 回归 ✅
- 全量 vitest 独立复跑：**319 passed / 0 failed**（与声明一致）
- **workspace 零写入实测**：跑真实 runCycle 套件（rsi_loop/scheduler/capability）前后，`~/.openclaw/workspace/memory/error-pattern-cards/` 均为 **0** 文件——NODE_ENV=test sink 守卫生效，无垃圾卡写入

### 10. 非目标 ✅（git diff f4cd31b(基线) → HEAD 核查）
- `src/evolution/`：**零改动** ✓
- `src/proposal-queue.ts`：**零改动** ✓
- constitution：无独立模块文件（仅注释提及），零改动 ✓
- 右链：`ProposalScorer` 仅签名开放——REGRESSION_PENALTY=0.5 + score/rank 第三参 `regressionPenaltyIds?`；注释明确"零调用点：仅开放签名不接线（另立 v5.7.x 评估）"；grep 实测 regressionPenaltyIds 仅出现于 proposal-scorer.ts（定义）与 proposal-scorer.test.ts（测试），**无任何接线调用**
- 改动文件均属目标内：analyzer(T3)/effect-tracker(T1)/verifier+proposer(T2)/rsi_loop+scheduler+capability+error-pattern-sink+reflect-stage(T3/T4 接线与组装点)/index.ts(公开面导出)

## 观察项（非阻塞，APPROVED-with-notes 无需返工）

1. `docs/roadmaps/swe-milestone-evidence-input-precision-feedback.md` 工作区有一处**纯空行插入**（+1 空行，无内容变化，未 commit）——疑 Jarvis 编辑误触，建议顺手 revert 或下次 commit 带上
2. 中文坑句级发现（上版本遗留类）：无——本版中文提取不在目标内（claw-rsi 规则输出结构文本，无中文 NLP）
3. package.json version 仍 5.5.5：按任务书"不 bump"，发布链负责，非偏差

## Verdict

**APPROVED** — 10/10 验收项通过，返工项零。请按发布链推进：Friday git-commit/push → Peter release-approval → Karen 发布（tag v5.6.0 + GH Release + npm publish 实证）。
