# PLAN Stage: claw-rsi v5.3.0 - Improvement History Analysis

**Pipeline**: pipeline-20260809-rsi530
**Version**: v5.3.0
**Date**: 2026-08-09
**Author**: ArchitectAgent
**Stage**: PLAN
**Project**: claw-rsi
**Project Location**: ~/workspace/osprojects/claw-rsi/

---

## 1. Problem Statement

claw-rsi v5.2.0 tracks per-proposal effects (before/after metrics) and manages proposal lifecycle through a priority queue. However, **no historical analysis** is performed:

1. **No unified history store**: EffectTracker persists effect records to JSON, AuditLineage tracks lifecycle in-memory. There is no unified, queryable history that combines both.
2. **No pattern analysis**: After 50+ improvement cycles, we cannot answer "what types of improvements work best?" or "which modules regress most?"
3. **No success rate statistics**: No aggregation of success/failure rates per improvement category, target module, or action type.
4. **No RL feedback loop**: Historical insights are not fed back to claw-rl as enriched learning signals.

The RSI engine records history but never learns from it.

## 2. User Stories

### US-1: Unified History Store
As a system operator, I want all improvement records (effects + audit lineage + queue status) persisted in a single queryable store, so that I can query the full lifecycle of any proposal.

### US-2: Pattern Analysis
As a developer, I want the system to identify patterns in improvement history (e.g., "tune actions on cog module have 80% success rate", "replace actions on harness module regress 40%"), so that future proposals can be prioritized more intelligently.

### US-3: Success Rate Statistics
As a system operator, I want success rate breakdowns by category (target module, action type, risk level), so that I can understand what works and what doesn't.

### US-4: RL Feedback
As a system architect, I want historical insights formatted as learning signals for claw-rl, so that the RL pipeline can use past improvement outcomes to guide future proposals.

### US-5: History Query API
As a developer, I want to query history by time range, target module, action type, or effect, so that I can build custom analysis on top of the history store.

## 3. Acceptance Criteria

- [ ] HistoryStore class: unified persistent store combining EffectRecord + AuditEntry + QueueEntry data
- [ ] PatternAnalyzer class: identifies category correlations and recurring issues
- [ ] SuccessRateStats class: computes success rates per category, ROI ranking
- [ ] RLFeedback class: formats historical insights as claw-rl learning signals
- [ ] History persisted to `.devclaw/rsi-history.json`
- [ ] RSIScheduler integrates HistoryStore (records completed proposals to history)
- [ ] rsi_status tool reports history summary + pattern insights
- [ ] All 161 existing tests pass + new tests
- [ ] `npm run build` succeeds
- [ ] CHANGELOG updated
- [ ] 9-Stage Pipeline execution (PLAN -> GOVERN)

## 4. Architecture Design (High-Level)

### Component Overview

```
claw-rsi v5.3.0
├── src/
│   ├── history-store.ts        # NEW: Unified history store
│   ├── pattern-analyzer.ts     # NEW: Pattern analysis on history
│   ├── success-rate-stats.ts   # NEW: Success rate aggregation
│   ├── rl-feedback.ts          # NEW: RL learning signal formatter
│   ├── scheduler.ts            # MODIFY: integrate HistoryStore
│   ├── tools/
│   │   └── rsi_status.ts       # MODIFY: +history summary +pattern insights
│   ├── capability/
│   │   ├── rsi-capability.ts   # MODIFY: +getHistory() +getInsights()
│   │   └── types.ts            # MODIFY: +HistorySummary +PatternInsight
│   └── index.ts                # MODIFY: export new modules
├── tests/
│   ├── history-store.test.ts   # NEW
│   ├── pattern-analyzer.test.ts # NEW
│   ├── success-rate-stats.test.ts # NEW
│   └── rl-feedback.test.ts     # NEW
└── .devclaw/
    └── rsi-history.json         # NEW: persisted history
```

### Component Responsibilities

| Component | Responsibility | Input | Output |
|-----------|---------------|-------|--------|
| HistoryStore | Persist unified history records; query by filter | EffectTracker + AuditLineage + ProposalQueue data | HistoryRecord[] |
| PatternAnalyzer | Identify patterns and correlations in history | HistoryStore | PatternInsight[] |
| SuccessRateStats | Aggregate success/failure rates per category | HistoryStore | SuccessRateReport |
| RLFeedback | Format insights as claw-rl learning signals | HistoryStore | RLFFeedback |

### Data Flow

```
RSI Cycle completes
  -> RSIScheduler gathers data from EffectTracker + AuditLineage + ProposalQueue
  -> Builds HistoryRecord[] (one per proposal)
  -> HistoryStore.record() + persist()

On-demand analysis:
  -> PatternAnalyzer.analyze() -> PatternInsight[]
  -> SuccessRateStats.compute() -> SuccessRateReport
  -> RLFeedback.generate() -> RLFFeedback

rsi_status tool:
  -> Includes history summary (total records, success rate)
  -> Includes top-3 pattern insights
```

### Relationship to Existing Components

```
EffectTracker (v5.2.0)  ──┐
AuditLineage (v2.0)     ──┼──> HistoryStore (v5.3.0 NEW)
ProposalQueue (v5.2.0)  ──┘         │
                                    ├──> PatternAnalyzer (v5.3.0 NEW)
                                    ├──> SuccessRateStats (v5.3.0 NEW)
                                    └──> RLFeedback (v5.3.0 NEW)
```

### Integration Points

| Component | Change Type |
|-----------|-------------|
| RSIScheduler | MODIFY: create HistoryStore, record after cycle |
| RSIScheduler.getStatus() | MODIFY: include history summary |
| rsi_status tool | MODIFY: +pattern insights +success rates |
| RSICapability | MODIFY: +getHistory() +getInsights() |
| IRSICapability | MODIFY: add interface methods |
| index.ts | MODIFY: export new modules |

## 5. Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| HistoryStore grows unbounded | Memory + disk usage | prune() method with maxAgeMs, default 90 days |
| PatternAnalyzer on empty history | No insights | Return empty arrays, not errors |
| RLFeedback format mismatch | claw-rl can't consume | Use JSON string, claw-rl parses |
| Existing test breakage | Regression | 161 tests as regression baseline |

## 6. Version Update

`package.json`: 5.2.0 -> 5.3.0

## 7. Pipeline Plan (9-Stage)

| Stage | SubStages | Owner | Real Task |
|-------|----------|-------|-----------|
| PLAN | requirements, architecture, version-planning | ArchitectAgent | This document |
| CODE | detailed-design, design-review, implementation, code-review, unit-test | CodeAgent / ArchitectAgent | 4 new modules + integration |
| BUILD | build-compile | ArchitectAgent | tsc |
| TEST | testing, acceptance | TestAgent | Edith independent verification |
| RELEASE | release, git-commit, release-approval | ArchitectAgent + Peter | Commit + approval |
| DEPLOY | deploy | ArchitectAgent | npm link + smoke test |
| OPERATE | operate, health-check | ArchitectAgent | Run RSI cycle, verify history recorded |
| OBSERVE | observe, metrics-collection, feedback | ArchitectAgent | Query history, run pattern analysis |
| GOVERN | govern, rsi-trigger, audit | ArchitectAgent | Audit history results + RL feedback |

## Gate Checklist

- [x] plan-approval-gate: This document
- [x] requirements-review-gate: Problem Statement + User Stories + Acceptance Criteria
- [x] architecture-review-gate: Component Responsibilities + Data Flow + Risk Assessment
