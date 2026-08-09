# Requirements Analysis: claw-rsi v5.2.0

**Version**: v5.2.0
**Date**: 2026-08-09

## Problem Statement / 问题背景

claw-rsi v5.1.0 实现了自动触发 RSI Cycle，首次产出真实 proposals（3 generated, 1 applied）。但改进效果不可追踪（无 before/after 对比），proposals 无优先级排序（按生成顺序处理）。

## User Stories / 用户故事

### US-1: Effect Measurement
As a system operator, I want to see before/after metrics for each applied improvement, so that I can verify the improvement actually worked.

### US-2: Proposal Prioritization
As a developer, I want proposals sorted by impact/effort/risk score, so that the most valuable improvements are applied first.

### US-3: Proposal Lifecycle
As a developer, I want proposals to go through a clear workflow (pending -> approved -> applied -> verified/rejected), so that I can track each proposal's status.

### US-4: Effect History
As a system operator, I want to see a history of all applied improvements and their effects, so that I can learn what works and what doesn't.

## Acceptance Criteria / 验收标准

- [ ] EffectTracker: records before/after metrics per applied proposal
- [ ] ProposalScorer: scores proposals by impact × effort × risk
- [ ] ProposalQueue: priority-ordered queue with status workflow
- [ ] Effect history persisted to file (JSON)
- [ ] RSIScheduler integrates EffectTracker
- [ ] rsi_status tool reports effect tracking summary
- [ ] All 137 existing tests pass + new tests
- [ ] npm run build succeeds
- [ ] CHANGELOG updated
