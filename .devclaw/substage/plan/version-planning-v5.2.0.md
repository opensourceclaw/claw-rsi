# Version Planning: claw-rsi v5.2.0

**Version**: v5.2.0
**Date**: 2026-08-09

## Version Scope

### In Scope (v5.2.0)
- EffectTracker: before/after metrics per applied proposal
- ProposalScorer: impact × effort × risk scoring
- ProposalQueue: priority queue with lifecycle management
- Scheduler integration: automatic effect tracking
- rsi_status: effect tracking summary

### Out of Scope (deferred to v5.3.0+)
- Improvement history pattern analysis (v5.3.0)
- Cross-project pattern validation (v5.3.0)
- Auto-rollback on regression (v5.3.0)

## Version Bump
- package.json: 5.1.0 -> 5.2.0
- plugin manifest: 5.1.0 -> 5.2.0

## Pipeline ID
- pipeline-20260809-rsi520

## 9-Stage Execution Plan
Second full 9-Stage run. Key difference from v5.1.0:
- OBSERVE will show before/after metrics for applied proposals
- GOVERN will audit effect tracking data quality
