# Version Planning: claw-rsi v5.1.0

**Version**: v5.1.0
**Date**: 2026-08-09

## Version Scope

### In Scope (v5.1.0)
- RSIScheduler class (interval-based trigger)
- Dry-run mode
- DevClaw plugin tools (rsi_run_cycle, rsi_status, rsi_pull_signals)
- Capability layer integration

### Out of Scope (deferred to v5.2.0+)
- Improvement effect tracking (v5.2.0)
- Proposal prioritization (v5.2.0)
- History analysis (v5.3.0)
- Pattern cross-validation enhancements

## Version Bump
- package.json: 5.0.1 -> 5.1.0
- plugin manifest: 5.0.1 -> 5.1.0

## Pipeline ID
- pipeline-20260809-rsi510

## First Full 9-Stage Execution
This version is the first to run through all 9 stages with real tasks:
- DEPLOY: Install as OpenClaw plugin
- OPERATE: Verify scheduler starts, health check
- OBSERVE: Run one RSI cycle, collect metrics
- GOVERN: Audit cycle results
