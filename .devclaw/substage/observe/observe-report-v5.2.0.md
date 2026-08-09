# Observe Report: claw-rsi v5.2.0

**Date**: 2026-08-09
**Status**: success
**PipelineId**: pipeline-20260809-rsi520

## RSI Cycle Execution (Second Real Run)
- Mode: non-dry-run
- Cycle success: true
- Proposals: 3 generated, 1 applied, 2 rejected
- Proposal structure: ImprovementProposal type (id, title, domain, description, expectedImpact, riskLevel, sourceFinding)

## Effect Tracking Results
- EffectTracker summary: {total: 0, improved: 0, regressed: 0, neutral: 0}
- Expected: at least 1 effect record for the 1 applied proposal
- Root cause: capability.runCycle() does not go through scheduler.triggerNow() where effect tracking hooks are

## Proposal Scoring Results
- ProposalScorer returns NaN for impact
- Root cause: ProposalScorer expects EvoProposal fields (targetModule, action, risk, currentValue, expectedValue)
- Actual proposals are ImprovementProposal type (domain, riskLevel, expectedImpact string)
- Field mapping needed

## Feedback
1. EffectTracker integration is incomplete: capability.runCycle() bypasses scheduler
2. ProposalScorer interface mismatch: expects EvoProposal, receives ImprovementProposal
3. Both issues are fixable without changing RSILoop core

## Comparison with v5.1.0
| Dimension | v5.1.0 | v5.2.0 |
|-----------|--------|--------|
| Proposals | 3 generated, 1 applied | 3 generated, 1 applied (same) |
| Effect tracking | Not available | Available but not recording (bug) |
| Proposal scoring | Not available | Available but NaN (interface mismatch) |
| Scheduler status | Works | Works |
