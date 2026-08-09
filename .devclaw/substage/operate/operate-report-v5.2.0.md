# Operate Report: claw-rsi v5.2.0

**Date**: 2026-08-09
**Status**: success
**PipelineId**: pipeline-20260809-rsi520

## Health Check
- HealthScore: 0 (standalone mode, no live claw-* instances)

## Scheduler Operation
- startScheduler({ enabled: true, dryRun: false }): SUCCESS
- runCycle(): SUCCESS (3 proposals, 1 applied)
- stopScheduler(): SUCCESS

## Issues Found

### Issue 1: EffectTracker not recording (severity: medium)
- EffectTracker.getSummary() returns {total:0, improved:0, regressed:0, neutral:0}
- Root cause: runCycle() called via capability layer, not scheduler.triggerNow()
- Scheduler.triggerNow() is where effect tracking hooks are, but capability.runCycle() bypasses it
- Fix needed: capability.runCycle() should delegate to scheduler.triggerNow()

### Issue 2: ProposalScorer returns NaN (severity: medium)
- ProposalScorer.score() returns NaN for impact
- Root cause: RSI Loop produces ImprovementProposal (proposer.ts), but ProposalScorer expects EvoProposal (evolution/types.ts)
- Field mismatch: targetModule vs domain, action vs (none), risk vs riskLevel, currentValue/expectedValue vs (none)
- Fix needed: ProposalScorer should accept ImprovementProposal or add adapter
