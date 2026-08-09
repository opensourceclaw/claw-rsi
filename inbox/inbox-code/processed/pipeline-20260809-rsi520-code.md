# Task: claw-rsi v5.2.0 - CODE Stage

**From**: ArchitectAgent
**To**: CodeAgent
**Date**: 2026-08-09
**Priority**: High
**PipelineId**: pipeline-20260809-rsi520
**Project**: claw-rsi
**Version**: v5.2.0
**Stage**: CODE
**Project Location**: ~/workspace/osprojects/claw-rsi/

---

## Background

v5.1.0 implemented auto-trigger RSI Cycle. First 9-Stage run produced 3 proposals, 1 applied. But no effect tracking (before/after metrics) and no proposal prioritization. v5.2.0 adds both.

PLAN Stage documents at:
- `.devclaw/substage/plan/requirements-analysis-v5.2.0.md`
- `.devclaw/substage/plan/architecture-design-v5.2.0.md`
- `.devclaw/substage/plan/version-planning-v5.2.0.md`

## Scope of Work

### 1. EffectTracker (src/effect-tracker.ts) - NEW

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
  persist(): void;
  load(): void;
}
```

Effect classification logic:
- delta > 5% on any key metric -> "improved"
- delta < -5% on any key metric -> "regressed"
- otherwise -> "neutral"

### 2. ProposalScorer (src/proposal-scorer.ts) - NEW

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
}
```

Scoring heuristics:
- impact: based on gap between currentValue and expectedValue (larger gap = higher impact)
- effort: based on EvoAction (tune=easy, replace=hard, add=medium)
- risk: based on EvoRisk field (low=0.9, medium=0.5, high=0.2)
- score = impact × effort × risk

### 3. ProposalQueue (src/proposal-queue.ts) - NEW

```typescript
type ProposalStatus = "pending" | "approved" | "applied" | "verified" | "rejected" | "rolled_back";

interface QueueEntry {
  proposal: EvoProposal;
  score: ProposalScore;
  status: ProposalStatus;
  addedAt: number;
  statusChangedAt: number;
  reason?: string;  // for rejected/rolled_back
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
  get size(): number;
}
```

### 4. Scheduler Integration (src/scheduler.ts) - MODIFY

- Add EffectTracker instance to RSIScheduler
- In triggerNow():
  - Before cycle: capture metrics snapshot (via observer)
  - After cycle: for each applied proposal, record before/after
  - Persist effects to file
- In getStatus(): add effect tracking summary

### 5. Evolution Types Update (src/evolution/types.ts) - MODIFY

Add:
- EffectRecord type
- ProposalStatus type
- QueueEntry type

### 6. rsi_status Tool Update (src/tools/rsi_status.ts) - MODIFY

Add effect tracking summary to output:
```typescript
interface StatusOutput {
  scheduler: SchedulerState;
  lastCycle: RSICycleResult | null;
  health: HealthSnapshot | null;
  effects: { total: number; improved: number; regressed: number; neutral: number }; // NEW
}
```

### 7. Index Update (src/index.ts) - MODIFY

Export: EffectTracker, ProposalScorer, ProposalQueue, EffectRecord, ProposalScore, ProposalStatus

### 8. Unit Tests - NEW

#### tests/effect-tracker.test.ts (8+ tests)
- recordBefore/recordAfter produces EffectRecord
- effect classification: improved (>5%), regressed (<-5%), neutral
- getHistory filters by proposalId
- getSummary counts correct
- persist/load roundtrip
- empty history returns empty array

#### tests/proposal-scorer.test.ts (6+ tests)
- score() returns 0-1 values
- impact based on gap
- effort based on action type
- risk based on EvoRisk field
- rank() sorts by score descending
- missing moduleMetrics still produces score

#### tests/proposal-queue.test.ts (8+ tests)
- add/next basic flow
- next returns highest score among approved
- approve/reject status transition
- markApplied/markVerified status transition
- markRolledBack status transition
- getAll filter by status
- size property
- empty queue next() returns null

## Version Update

- `package.json`: 5.1.0 -> 5.2.0
- `claw_rsi_plugin/openclaw.plugin.json`: 5.1.0 -> 5.2.0
- `openclaw.plugin.json`: 5.1.0 -> 5.2.0

## Acceptance Criteria

- [ ] EffectTracker implemented with persistence
- [ ] ProposalScorer implemented with impact×effort×risk
- [ ] ProposalQueue implemented with lifecycle
- [ ] Scheduler integrates EffectTracker
- [ ] rsi_status includes effect summary
- [ ] All 137 existing tests pass + 22+ new tests
- [ ] `npm run build` succeeds
- [ ] CHANGELOG.md updated

## Important Notes

- ⚠️ Do NOT create GitHub Release
- ⚠️ Use English only
- ⚠️ Do NOT modify RSILoop core logic
- ⚠️ Effect threshold: 5% change = improved/regressed
- ⚠️ Default storage path: .devclaw/rsi-effects.json

## Output Document

After completion, create response in `inbox/inbox-results/` with:
- Completion status
- Files changed
- Test results
- Build status

## Project Location

`~/workspace/osprojects/claw-rsi/`
