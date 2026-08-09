# Architecture Design: claw-rsi v5.2.0

**Version**: v5.2.0
**Date**: 2026-08-09

## Component Changes / 组件变更

### NEW: src/effect-tracker.ts
- EffectTracker class: before/after metrics recording
- EffectRecord: proposalId, beforeMetrics, afterMetrics, delta, effect classification
- Storage: JSON file persistence (.devclaw/rsi-effects.json)
- Methods: recordBefore(), recordAfter(), getHistory(), getSummary(), persist(), load()

### NEW: src/proposal-scorer.ts
- ProposalScorer class: scores proposals by impact × effort × risk
- Uses EvoProposal.risk field + ImprovementScorer module metrics
- ProposalScore: { proposalId, impact, effort, risk, score }
- Methods: score(), rank()

### NEW: src/proposal-queue.ts
- ProposalQueue class: priority-ordered queue with lifecycle
- ProposalStatus: pending -> approved -> applied -> verified/rejected/rolled_back
- QueueEntry: { proposal, score, status, addedAt, statusChangedAt }
- Methods: add(), next(), approve(), reject(), markApplied(), markVerified(), markRolledBack()

### MODIFY: src/scheduler.ts
- Integrate EffectTracker: after cycle, record before/after for applied proposals
- triggerNow(): capture metrics before cycle, after cycle, record effects
- getStatus(): include effect tracking summary

### MODIFY: src/evolution/types.ts
- Add EffectRecord, ProposalStatus, QueueEntry types

### MODIFY: src/tools/rsi_status.ts
- Add effect tracking summary to output

### MODIFY: src/index.ts
- Export EffectTracker, ProposalScorer, ProposalQueue

## Interface Definitions / 接口定义

### EffectTracker
```typescript
interface EffectRecord {
  proposalId: string;
  beforeMetrics: Record<string, number>;
  afterMetrics: Record<string, number>;
  appliedAt: number;
  measuredAt: number;
  effect: "improved" | "regressed" | "neutral";
  delta: Record<string, number>;
}
```

### ProposalScorer
```typescript
interface ProposalScore {
  proposalId: string;
  impact: number;    // 0-1
  effort: number;    // 0-1 (1=easy)
  risk: number;      // 0-1 (1=safe)
  score: number;     // impact × effort × risk
}
```

### ProposalQueue
```typescript
type ProposalStatus = "pending" | "approved" | "applied" | "verified" | "rejected" | "rolled_back";
```

## Risk Assessment / 风险评估

### Risk 1: Effect measurement noise
- **Impact**: Low - may show neutral when actually improved
- **Mitigation**: Use threshold (>5% change = improved, <5% = neutral)

### Risk 2: Scoring weights suboptimal
- **Impact**: Low - proposals still processed, just order may differ
- **Mitigation**: Configurable weights, start with equal weighting

### Risk 3: File storage corruption
- **Impact**: Medium - effect history lost
- **Mitigation**: Atomic write (temp file + rename), backup on load
