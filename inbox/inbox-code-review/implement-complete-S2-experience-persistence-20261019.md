# Report: claw-rsi — S2 经验持久化底座（半自动回路）

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-19
**PipelineId**: pipeline-20261019-S2-experience-persistence-implement
**Branch**: `feat/experience-persistence`（基于 main `298eb05`）
**Commit**: 未提交 — CODE 阶段边界；建议按三批分 commit（Friday 收口）

---

## Completed

### 批 1 · 底座

- `types.ts`：`FailureLayer`（contract/skill/action/trajectory）+ `ActivationTiming` + `OriginRunRef`；`MinedPatternType` 四类扩展；`MinedPattern` 增 `failureLayer`/`activationTiming`/`originRuns`/`verificationEvidence`/`lastValidatedAt`（全可选，legacy 零变化）。
- `pattern_store.ts`（新）：`.devclaw/rsi-patterns.json` 原子写（同目录 temp + rename；序列化失败清理 temp、原文件不动）；读取宽容（缺失/损坏 ⇒ 空库）。
- `pattern_library.ts`：可选 `storagePath`（构造时重载、update/ingest/verify 后原子持久化）；`patternVerification` **只读验证证据**（`verificationEvidence` 优先，`supportingEvidence` 兼容回退；`originRuns` 永不参与）；`verify(cardId, evidence, {humanConfirmed})` — skill/trajectory 无人工确认返回 `requires-human-confirmation` 且不晋级；新增 `ingestCards()` 入库入口。
- `pattern_merger.ts`：来源/证据并集（B3 修复）；合并按 type 隔离（不同层同文本不并卡）。

### 批 2 · 采集与归因

- `run_ledger_adapter.ts`（新）：只有携带完整 trajectory 字段（stdout/files/errors/config）的 ledger 条目才适配；元数据条目返回 `null`，不造源。
- `experience_miner.ts`（新）：四层确定性分类；contract/action 置信度 0.9（错误源）/0.6（stdout），skill/trajectory 0.6/0.3 且晋级走人工确认；产卡只带 `originRuns`，无任何验证证据。

### 批 3 · 回路接线

- `experience_context.ts`（新）：
  - `buildReferenceInjection()`：下一 run 引用块，每条强制携带 `PATTERN_REVERIFY_NOTICE`；
  - `verifyWithSandboxEvidence()`：证据取自 `rsi-measure-runs.json#<contrastId>`，无 measured contrast ⇒ `no-evidence`，不造 `reverify:*`。
- `cycle-evidence.ts`：`experienceCards` provenance 面（cardId/layer/originRuns/verification/evidence），由 `experienceCards` 开关控制；关闭或空库 ⇒ 键缺席（逐字节不变）。
- `RSIConfig.experienceCards`（默认 false）+ scheduler/capability 透传；`index.ts` 导出新 API。

## Test Results（内建质量）

- `npm run typecheck`：PASS
- 定向：`experience_miner.test.ts` 7 例 + `experience_persistence.test.ts` 9 例，**16/16**
- 全量：**79 files / 779 tests 全绿**（基线 771 + 8）

## 验收映射

- **T-PERSIST** ✅ 3/3 跨实例一致；原子写失败原文件不变、无 temp 残留。
- **T-SPLIT** ✅ `originRuns` 非空且无证据 ⇒ unverified；legacy `supportingEvidence` 仍可验证。
- **T-MERGE** ✅ 两次 run 的 originRuns/证据并集保留。
- **T-VERIFY** ✅ contract/action 凭证据晋级；skill/trajectory 无人工确认不晋级，`humanConfirmed:true` 可晋级。
- **T-LOOP** ✅ run A 产卡→重载→reference 提示→run B→contract 凭 sandbox contrast 晋级；action/trajectory/skill 保持 unverified。
- **回归** ✅ 全量 779；trajectory 缺失记录不入回路（适配器测试钉住）。

## 红线

- 无验证证据永不晋升：`originRuns`/频次增长不改变 verification；
- skill/trajectory 晋级必须人工确认；
- autonomyLevel 未引入任何字段/开关（恒 L1-L2）；
- 新字段全可选、`storagePath` 缺省不写文件；既有 golden 全绿。

## Notes

- 生产 `rsi-history.json` 当前仍无 trajectory（spike B1），适配器只接受真正携带轨迹的 ledger 条目；本批不做轨迹采集器。
- `PatternLibrary` 默认仍为内存模式（向后兼容）；接入方传 `storagePath: patternStorePath(workspace)` 即启用持久化。
- `PatternMerger` 的 type 隔离是对既有合并行为的修正（防止四类扩展后跨层并卡），全量回归已确认无副作用。

—— Jarvis(CodeAgent) 2026-10-19
