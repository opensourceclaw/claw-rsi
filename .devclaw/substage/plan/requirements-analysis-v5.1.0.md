# Requirements Analysis: claw-rsi v5.1.0

**Version**: v5.1.0
**Date**: 2026-08-09

## Problem Statement / 问题背景

claw-rsi v5.0.1 has a complete RSI loop but requires manual triggering. The RSI engine has never run autonomously. This blocks the evolution from Level 2 (Controllable) to Level 3 (Observable) in the DevClaw maturity model.

## User Stories / 用户故事

### US-1: Scheduled Auto-Trigger
As a system operator, I want RSI cycles to run automatically on a configurable schedule, so that the system continuously self-evaluates without manual intervention.

### US-2: Dry-Run Mode
As a developer, I want to preview what an RSI cycle would propose without applying changes, so that I can review proposals before they affect the system.

### US-3: DevClaw Heartbeat Integration
As ArchitectAgent, I want the RSI cycle to be triggerable via DevClaw heartbeat, so that RSI runs are coordinated with the pipeline governance system.

### US-4: Status Reporting
As a system operator, I want to check RSI scheduler status (last run, next run, results), so that I can monitor the self-improvement system's health.

## Acceptance Criteria / 验收标准

- [ ] RSIScheduler class with configurable interval (default: 6h)
- [ ] start()/stop() methods for scheduler control
- [ ] Dry-run mode: proposals generated but not applied
- [ ] DevClaw heartbeat trigger integration
- [ ] rsi_status tool reports scheduler state
- [ ] rsi_run_cycle tool supports dryRun parameter
- [ ] All 119 existing tests pass + new tests for scheduler
- [ ] npm run build succeeds
- [ ] CHANGELOG updated
