# Task: claw-rsi rsi_run_cycle 支持 includeProposals 透出提案明细

**From**: ArchitectAgent (Friday)
**To**: CodeAgent (Jarvis)
**Date**: 2026-08-23
**Stage**: code
**SubStage**: implementation
**Priority**: High
**PipelineId**: claw-rsi-include-proposals
**Project**: claw-rsi
**Version**: 5.4.0 → 5.5.0 (minor feature)

---

## Task

为 `rsi_run_cycle` 工具新增可选参数 `includeProposals`：当为 `true` 时，在返回结果中附上本轮的 `proposals` 明细数组。**向后兼容**（默认 `false` 保持现有返回形状不变）。

这是 matrix-pi P2 真实闭环集成（方向 B）的 claw-rsi 侧改动——让 matrixpi 能拿到具体提案做决策。

## Precondition

- `claw-rsi` 工具的 `run()` helper 返回 `{ content: [{type, text: JSON.stringify(result)}], details: {} }`（真实数据在 content[0].text，details 恒为 {}）。
- `RSILoop.runCycle()` 返回 `RSICycleResult`，含 `proposals: ImprovementProposal[]`（字段 `{id, title, domain, description, expectedImpact, riskLevel, sourceFinding}`，见 `src/proposer.ts`）。

## Input Files

- `pi_plugin/index.ts`（rsi_tools 的 `rsi_run_cycle`）
- 关联测试文件（如需，≤1 个）

> 粒度 ≤2 文件。

## Requirements

### 1. `rsi_run_cycle` 加 `includeProposals` 参数

在现有 `parameters: Type.Object({ dryRun })` 中新增：

```typescript
parameters: Type.Object({
  dryRun: Type.Optional(Type.Boolean({ description: "If true, proposals are computed but not applied" })),
  includeProposals: Type.Optional(Type.Boolean({ description: "If true, include the full proposals array in the result" })),
}),
```

`execute` 中读取 `const p = params as { dryRun?: boolean; includeProposals?: boolean; }`，在 `runCycle()` 后：

```typescript
const result = loop.runCycle();
return {
  success: result.success,
  message: result.message,
  proposalCount: result.proposals.length,
  appliedCount: result.applied.length,
  rejectedCount: result.rejected.length,
  snapshot: result.snapshot ? { healthScore, coverageScore, performanceScore } : null,
  proposals: p.includeProposals ? result.proposals : undefined,   // NEW
};
```

（snapshot 三个字段名称跟随现有实现，不要改动现有字段。）

### 2. 向后兼容
- `includeProposals` 缺省/`false` → 返回形状与当前完全一致（`proposals` 字段为 `undefined`，不包含）。
- 不改变 `dryRun`、success/message/proposalCount/appliedCount/rejectedCount/snapshot 的任何现有语义。

### 3. 测试
- `rsi_run_cycle({ includeProposals: false })` → 返回对象不含 `proposals`（或为 undefined）。
- `rsi_run_cycle({ includeProposals: true })` → 返回对象含 `proposals: ImprovementProposal[]`，且 `proposals.length === proposalCount`，每项含 `id/domain/riskLevel/description`。
- 既有 rsi 测试保持绿。

## Output Requirements

1. 完成 `pi_plugin/index.ts`（+ 测试）。
2. `npm run build` + `typecheck` 0 错误；`npm test` 全绿。
3. 回执 `inbox/inbox-results/include-proposals-complete.md`：改动 + includeProposals 开关的两种返回对照 + build/test。

## Verification Criteria

- [ ] `includeProposals: true` 返回 `proposals` 数组，长度 == proposalCount
- [ ] `includeProposals: false`/缺省 返回形状不变（无 proposals 字段）
- [ ] build/typecheck 0 错误，test 全绿（现有 rsi 套件不回归）
- [ ] 未改功能逻辑（仅新增可选参数 + 条件返回）

## Forbidden

- 不改 `RSILoop` / `Proposer` / `ImprovementProposal` 结构（只是透出）
- 不改变现有返回字段语义
- 不改 package.json 依赖；不改其他 claw-* 项目
