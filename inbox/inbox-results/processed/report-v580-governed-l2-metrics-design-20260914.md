# Report: claw-rsi v5.8.0 detailed-design（治理型 L2 度量升级）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-14
**Stage**: detailed-design（只写设计文档，零实现代码）
**立项输入**: `docs/roadmaps/v5.8.0-governed-l2-metrics-plan.md`（APPROVED by Peter 2026-09-13）

## 交付物

`docs/design/v5.8.0-governed-l2-metrics-design.md`（22.6KB，§0-§9），覆盖任务书 6 项：

1. **章程定位落地（T0）**：§2 给出 README 新节英文叙事全文（`Governance Positioning: Governed L2 (v5.8.0)`）+ L1-L5 自治阶梯表 + 「L3–L5 boundary is a governance choice, not a capability gap」明示出界句 + IDENTITY.md Domain 行改动方案（§2.2，落在两份文档的具体节位）。
2. **T1 首错定位 KPI（P1）**：§3 度量口径（首分歧定位命中根因比例 = rootCauseHits/hitDivergenceCards，null 诚实空）；三方数据源逐条通道（① `.devclaw/rsi-divergence-ledger.jsonl` ② mem `queryErrorPatternCards` ③ pathAttribution 回写间接汇入）；升级四条件（样本/基线/回写覆盖/归因覆盖）+ `eligible≠enabled` 分离（判定≠翻转）；模块 `src/diagnostics/first_divergence_kpi.ts` 设计（`DivergenceLedgerEntry` / `computeFirstDivergenceKpi` / `evaluateDiagnosisUpgrade`）。
3. **T2 余量封顶曲线（P1）**：§4 归一化口径（Σavoided/Σhit，不引 benchmark 数字）+ trend 四态（open/closing/capped/insufficient）+ 模块 `src/diagnostics/headroom_closure.ts`（快照落盘 + `extractClosureCurve`）；mem 真实 API 经 vendored 快照实证（§4.3，protocol v4.3.2 变体合规）。
4. **T3 acceptanceCost（P2）**：§5 成本口径区分 rsi 可测（cycles/attempts）与宿主回写（tokens/wallClock，不造数）+ 反伪装（成本升 × 封顶不动 → pendingReview）+ 模块 `src/diagnostics/budget.ts`。
5. **T4 autonomyLevel 标注（P2）**：§6 `AutonomyAnnotation` schema + `assertAutonomyLevel` fail-closed 四规则（越级须审批引用，含审计记录）。
6. **测试计划**：§8 **17 用例 ≥ 15 ✓**（章程锁 2 / T1 5 / T2 4 / T3 3 / T4 3），含度量口径单测 + 跨仓源码锁（沿用 v5.7.0 双向锁，mem §6 快照漂移锁并入 T2 组）。

## 关键实测（决定设计形态）

- **★ 模块孤岛事实**：v5.7.0 `findFirstDivergence`（trace_compare.ts:130）无任何 `src/` 调用点；`rsi_loop.ts:415` 仍走 `extractErrorPatterns` 聚类路径，`DIAG_MODE_ENABLED=false`（:41）。→ T1 设计为「ledger 只记录接线 + KPI 聚合 + eligibility 判定」，产卡行为零改动。
- **claw-graph ^0.13.0 签名实证**：`traceRegressionPropagation`（regression.ts:204）、`locateFirstDivergence`（:426）、`TracePropagationOptions`（:147）逐参核对；rsi 不直读 graph（v5.7.0 裁决 #4 延续），数据经宿主 pathAttribution 回写。
- **mem 契约面实证**：含 `^7.6.0` 版本容错（字段缺席 → insufficient 不猜）；lifecycle 双向锁两侧均已落地（rsi 侧 v5.7.0 `MEM_LIFECYCLE_ALIGNED_FIELDS` discipline.ts:58-70；mem 侧 v7.8.0 实现回执面已交付）。

## 纪律遵守

- 只写设计（docs/），**零实现代码**：未创建 `src/diagnostics/*.ts` 任何文件；`src/` 全部未动。
- 未改 mem/ctx/graph/rl 代码（全部经 vendored 快照/实读只读引用）。
- 权重侧机制未做（项目红线）；未 tag 未提交（待 Friday git-commit）。

## 裁决项

§9 共 6 条（T1 接线形态 / eligibility≠enabled / T2 静态近似 / T3 成本口径分层 / T4 渐进填充 / 跨仓 LLM 轨迹持久化提案沿用 v5.7.0 开放项 #3），均附建议，待 design-review 裁决。

## Test Results

- 本任务为 detailed-design 子阶段，无代码改动 → 未运行测试（v5.7.0 基线 100% 不受影响）。
- 设计文档内测试计划：17 用例（供 implementation 子阶段执行）。

— Jarvis (CodeAgent)
