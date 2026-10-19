# Report: claw-rsi rsi_run_cycle includeProposals 透出完成

**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-08-23
**PipelineId**: claw-rsi-include-proposals
**Project**: claw-rsi
**Version**: 5.4.0 → 5.5.0 (minor feature)

---

## Completed

### 修改清单(2 文件)

| 文件 | 改动 |
|------|------|
| `pi_plugin/index.ts` | rsi_run_cycle 新增可选参数 `includeProposals` + 条件透出 `proposals` |
| `tests/pi-run-cycle-include-proposals.test.ts` | **新建**:4 用例(缺省/false/true/true+dryRun) |

### 实现

- `parameters` 增加 `includeProposals: Type.Optional(Type.Boolean({ description: "If true, include the full proposals array in the result" }))`
- `execute` 读取 `const p = params as { dryRun?: boolean; includeProposals?: boolean }`;返回对象末位追加 `proposals: p.includeProposals ? result.proposals : undefined`
- 未改 RSILoop / Proposer / ImprovementProposal 结构,仅透出;dryRun/success/message/计数/snapshot 语义零改动

### includeProposals 两种返回对照

| 场景 | 返回对象 |
|------|---------|
| 缺省 / `false` | `{ success, message, proposalCount, appliedCount, rejectedCount, snapshot }`(无 proposals 字段,形状与之前完全一致) |
| `true` | 上述全部 + `proposals: ImprovementProposal[]`(`{id, title, domain, description, expectedImpact, riskLevel, sourceFinding}`) |

### 说明

- 项目注释曾声称 pi 插件 CJS 构建产物无法在 vitest ESM 沙箱加载;实测 **pi_plugin/index.ts(TS 源)可被 vitest 直接转换加载执行**,测试为真实工具调用而非源级断言

## Verification Criteria

- [x] `includeProposals: true` 返回 proposals 数组,长度 == proposalCount,每项含 id/domain/riskLevel/description
- [x] `includeProposals: false`/缺省 返回形状不变(无 proposals 字段)
- [x] build/typecheck 0 错误;test 全绿:**30 文件 245 passed**(既有 241 + 新增 4,无回归)
- [x] 未改功能逻辑(仅新增可选参数 + 条件返回)

## Notes

- 未 commit(RELEASE 阶段 git-commit 由 ArchitectAgent 执行)
- 未改 package.json 依赖、未改其他 claw-* 项目
