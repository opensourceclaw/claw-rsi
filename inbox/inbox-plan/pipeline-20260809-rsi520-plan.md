# PLAN Stage: claw-rsi v5.2.0 - Improvement Effect Tracking & Proposal Prioritization

**Pipeline**: pipeline-20260809-rsi520
**Version**: v5.2.0
**Date**: 2026-08-09
**Author**: ArchitectAgent
**Stage**: PLAN
**Project**: claw-rsi
**Project Location**: ~/workspace/osprojects/claw-rsi/

---

## 1. Problem Statement / 问题背景

claw-rsi v5.1.0 实现了自动触发 RSI Cycle，在 9-Stage 实战中首次产出了真实 proposals（3 generated, 1 applied）。但存在两个问题：

1. **改进效果不可追踪**：applied proposal 后没有 before/after 对比，不知道改进是否有效
2. **proposals 无优先级**：3 个 proposals 按生成顺序处理，没有基于 impact/effort/risk 排序

这意味着 RSI 引擎虽然点火了，但不知道"改进是否真的改好了"。

## 2. User Stories / 用户故事

### US-1: Effect Measurement
As a system operator, I want to see before/after metrics for each applied improvement, so that I can verify the improvement actually worked.

### US-2: Proposal Prioritization
As a developer, I want proposals sorted by impact/effort/risk score, so that the most valuable improvements are applied first.

### US-3: Proposal Lifecycle
As a developer, I want proposals to go through a clear workflow (pending -> approved -> applied -> verified/rejected), so that I can track each proposal's status.

### US-4: Effect History
As a system operator, I want to see a history of all applied improvements and their effects, so that I can learn what works and what doesn't.

## 3. Acceptance Criteria / 验收标准

- [ ] EffectTracker class: records before/after metrics per applied proposal
- [ ] ProposalScorer class: scores proposals by impact × effort × risk
- [ ] ProposalQueue class: priority-ordered queue with status workflow
- [ ] Effect history persisted to file (JSON)
- [ ] RSIScheduler integrates EffectTracker (applied proposals tracked automatically)
- [ ] rsi_status tool reports effect tracking summary
- [ ] All 137 existing tests pass + new tests
- [ ] `npm run build` succeeds
- [ ] CHANGELOG updated
- [ ] 9-Stage Pipeline execution (PLAN -> GOVERN)

## 4. Architecture Design / 架构设计

### Component Overview

```
claw-rsi v5.2.0
├── src/
│   ├── effect-tracker.ts      # NEW: EffectTracker - before/after metrics
│   ├── proposal-scorer.ts     # NEW: ProposalScorer - impact×effort×risk
│   ├── proposal-queue.ts      # NEW: ProposalQueue - priority queue + lifecycle
│   ├── scheduler.ts           # MODIFY: integrate EffectTracker
│   ├── tools/
│   │   └── rsi_status.ts      # MODIFY: +effect tracking summary
│   ├── evolution/
│   │   └── types.ts           # MODIFY: +EffectRecord, +ProposalStatus
│   └── index.ts               # MODIFY: export new modules
├── tests/
│   ├── effect-tracker.test.ts # NEW
│   ├── proposal-scorer.test.ts # NEW
│   └── proposal-queue.test.ts # NEW
```

### EffectTracker Design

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

class EffectTracker {
  constructor(storagePath?: string);  // default: .devclaw/rsi-effects.json
  recordBefore(proposalId: string, metrics: Record<string, number>): void;
  recordAfter(proposalId: string, metrics: Record<string, number>): EffectRecord;
  getHistory(proposalId?: string): EffectRecord[];
  getSummary(): { total: number; improved: number; regressed: number; neutral: number };
  persist(): void;  // write to file
  load(): void;     // load from file
}
```

### ProposalScorer Design

```typescript
interface ProposalScore {
  proposalId: string;
  impact: number;    // 0-1: how much improvement expected
  effort: number;    // 0-1: 1=easy, 0=hard
  risk: number;      // 0-1: 1=safe, 0=dangerous
  score: number;     // impact × effort × risk
}

class ProposalScorer {
  score(proposal: EvoProposal, moduleMetrics?: ModuleMetrics): ProposalScore;
  rank(proposals: EvoProposal[], moduleMetrics?: ModuleMetrics): ProposalScore[];
  // uses ImprovementScorer data + proposal risk field
}
```

### ProposalQueue Design

```typescript
type ProposalStatus = "pending" | "approved" | "applied" | "verified" | "rejected" | "rolled_back";

interface QueueEntry {
  proposal: EvoProposal;
  score: ProposalScore;
  status: ProposalStatus;
  addedAt: number;
  statusChangedAt: number;
}

class ProposalQueue {
  add(proposal: EvoProposal, score: ProposalScore): void;
  next(): QueueEntry | null;          // highest score with status="approved"
  approve(proposalId: string): void;
  reject(proposalId: string, reason: string): void;
  markApplied(proposalId: string): void;
  markVerified(proposalId: string, effect: EffectRecord): void;
  markRolledBack(proposalId: string): void;
  getAll(status?: ProposalStatus): QueueEntry[];
  size: number;
}
```

### Data Flow

```
RSI Cycle
  -> Proposer generates proposals
  -> ProposalScorer.score() each proposal
  -> ProposalQueue.add() with score
  -> Queue.next() returns highest-score approved proposal
  -> EffectTracker.recordBefore() (snapshot metrics)
  -> Evolution.evolve() applies proposal
  -> EffectTracker.recordAfter() (snapshot metrics)
  -> EffectTracker determines: improved/regressed/neutral
  -> Queue.markVerified() with effect record
  -> EffectTracker.persist() to file
```

### Integration with RSIScheduler

- `triggerNow()`: after cycle completes, if proposals were applied, EffectTracker records before/after
- `getStatus()`: includes effect tracking summary in scheduler state

## 5. Version Update

`package.json`: 5.1.0 -> 5.2.0

## 6. Pipeline Plan (9-Stage)

| Stage | SubStages | Owner | Real Task |
|-------|----------|-------|-----------|
| PLAN | requirements, architecture, version-planning | ArchitectAgent | This document |
| CODE | detailed-design, design-review, implementation, code-review, unit-test | CodeAgent | 3 new modules + scheduler integration |
| BUILD | build-compile | ArchitectAgent | tsc |
| TEST | testing, acceptance | TestAgent | Edith independent verification |
| RELEASE | release, git-commit, release-approval | ArchitectAgent + Peter | Commit + approval |
| DEPLOY | deploy | ArchitectAgent | npm link + smoke test (v5.1.0 baseline) |
| OPERATE | operate, health-check | ArchitectAgent | Run RSI cycle with effect tracking |
| OBSERVE | observe, metrics-collection, feedback | ArchitectAgent | Verify before/after metrics recorded |
| GOVERN | govern, rsi-trigger, audit | ArchitectAgent | Audit effect tracking results |

### Key Difference from v5.1.0

v5.1.0 的 OBSERVE 只看到 "3 proposals, 1 applied"。v5.2.0 的 OBSERVE 应该看到：
- Proposal A: impact=0.8, effort=0.9, risk=0.9, score=0.648 -> applied -> metrics improved +12%
- Proposal B: impact=0.3, effort=0.5, risk=0.7, score=0.105 -> rejected (low score)
- Proposal C: impact=0.6, effort=0.8, risk=0.8, score=0.384 -> pending

---

## Gate Checklist

- [x] plan-approval-gate: This document
- [x] requirements-review-gate: Problem Statement + User Stories + Acceptance Criteria
- [x] architecture-review-gate: Component Changes + Interface Definitions + Risk Assessment
