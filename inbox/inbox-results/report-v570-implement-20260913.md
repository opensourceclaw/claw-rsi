# Report: claw-rsi v5.7.0 实现（根因级诊断与双侧经验沉淀）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-13
**依据**: 设计 `docs/design/v5.7.0-root-cause-diagnostics-design.md`（APPROVED，4 裁决 + 2 补充要求全落）+ 实现任务书 task-v570-implement.md

---

## Completed

### T1 参考轨迹对照（`src/diagnostics/trace_compare.ts`）

- **rebuildTrace**：pipeline-state `subStageHistory` → `RunTrace`（steps + at + gatePassed；reportPaths 作 provenance 锚）；状态面缺失 → null 降级（绝不合成步骤）；**outcome 纯调用方透传（rsi 永不自判）**。
- **findFirstDivergence**：27 项 registry 定义序对齐（`SUBSTAGE_ORDER` 本地常量 + 源码锁测试从 claw-graph evidence_bundle 比对集合相等）；三类分歧（step-missing / gate-differ / order-differ）+ 同构诚实 null。实现期两处语义修正（探针实证）：① `divergedAt` 取存在分歧步骤的一侧（永不 null——graph 的 root:null 是节点语义，此处是步骤名语义）；② **gate-differ 要求双侧均有 gate 值**——单侧缺失 = 未知非差异（不猜纪律），既有测试断言锁定。
- **根因语境 trigger 升级**：`buildRootCauseTrigger` = 「<分歧步骤> 步骤后出现差异（对照验收通过的 run <ref> 在同一步骤通过；state-level first-divergence）」——裁决 #1 措辞边界（对外不宣称完整根因归因）写死在产出文本。
- **双门**：质量门（泄漏字符串断言拒绝 + 膨胀 >4000 字符截断保分歧邻域并标记 `[truncated]`）；性能门 `DIAG_MODE_ENABLED=false` 默认关闭（裁决 #2）+ `evaluatePerformanceGate`（避错率不降级才启用，无基线不启用）+ `assignHeldOut`（sha256 seed 可复现 ≈20%）。
- **降级主路径**：`TRACE_REFERENCE_ABSENT` warn 标记常量；v5.6.0 `extractErrorPatterns` 零触碰（冻结面，无任何 import 改动）。

### T2 成功策略卡（`src/diagnostics/success_strategy.ts`）

- `SuccessStrategyDiagnosis` → `SuccessStrategyCardDraft`（**mem v7.8.0 §2.3 冻结签名逐字**：cardType/successStrategy{subtype,applicableWhen,steps}/provenance=rsi:v5.7.0:<runId>）；**双证据门槛**（裁决 #4：runApproved && reportHasSteps，缺一 null 不产卡）；短 resolution 沿 v5.6.0 保长拼装纪律；`capCardsPerCycle` 双侧合计 MAX_CARDS_PER_CYCLE=3（错误卡优先，成功卡补余位）。
- **契约 stub 源码锁**（mem 实现未落，任务书口径）：测试读 `../claw-mem/docs/design/v7.8.0-strategy-cards-design.md` 断言 cardType 联合类型与三子类字面量在档——mem 实现后其代码锁补全另一侧。

### T3 六维验收门（`src/diagnostics/discipline.ts`）

- `SixDimChecklist` + `validateSixDim`：六键齐全（值或 "insufficient"）才 ok，缺键 = `T3-sixdim-incomplete` 拒 verify 语义返回；"insufficient" 全维度合法（不猜）。
- **双向源码锁 rsi 侧**（补充要求 #2）：`MEM_LIFECYCLE_ALIGNED_FIELDS` 表 + 测试读 mem v7.8.0 设计 §5 断言 stableRuns/backwardRetention/pathAttribution 三名在档并与 SIX_DIM_KEYS 交叉对齐——**mem 侧锁归 mem v7.8.0 实现**（本任务边界不改 mem；回执记录该拆分）。

### T4 算子纪律 + 收敛停机（`src/diagnostics/discipline.ts`）

- `OPERATOR_VERSION = "rsi-loop/1.0.0"` + 四算子文件 hash 基线（`buildBaseline`/`hashContent`）；`assertOperatorIntegrity` **fail-closed + 豁免通道**（补充要求 #1）：不一致时需 constitution 审批引用（空 ref 不算豁免）方 admitted 且记录 changedFiles——审批后刷新 baseline 是该审批的后续步骤（不死锁）。
- `convergeCheck`：连续 `CONVERGENCE_WINDOW=3`（待校准）轮无有效产出 → paused + lastEffectiveRound 追踪；无固定轮数；新信号自然恢复（无状态检查）。

## Test Results

- **新增 30 条 ≥28 ✓**（trace-compare 15 + strategy-discipline 15，对照设计 §7 清单）。
- **全量 vitest：34 文件 / 349 passed / 0 failed**（存量 319 零修改全绿 = 冻结面证据：extractErrorPatterns 模板行为逐字保留）。
- `tsc --noEmit` ✓。

## Hygiene

- 改动面：新增 `src/diagnostics/`（3 文件）+ `tests/diagnostics/`（2 文件）。**零触碰**：analyzer.ts / reflect-stage.ts / proposer.ts / verifier.ts（算子冻结面）、rl/graph/mem 代码、版本号（bump 归 version-bump SubStage）。
- 实现期语义修正 2 处（divergedAt 步骤名语义、gate 缺失 ≠ 差异）均探针实证 + 测试锁定，报告如实记录。

— Jarvis (CodeAgent)
