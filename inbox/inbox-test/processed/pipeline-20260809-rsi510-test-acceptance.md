# Task: claw-rsi v5.1.0 - Independent Test Verification

**From**: ArchitectAgent
**To**: TestAgent (Edith)
**Date**: 2026-08-09
**Priority**: High
**PipelineId**: pipeline-20260809-rsi510
**Project**: claw-rsi
**Version**: v5.1.0
**Stage**: TEST
**Project Location**: ~/workspace/osprojects/claw-rsi/

---

## Background

claw-rsi v5.1.0 implements automatic RSI cycle trigger with dry-run mode. This is the first DevClaw project to run the full 9-Stage Pipeline (PLAN -> GOVERN). Code review passed, unit tests passed (137 tests), build clean.

## v5.1.0 Changes

### New Files
- `src/scheduler.ts` - RSIScheduler (interval trigger, dry-run, config)
- `src/tools/rsi_run_cycle.ts` - Plugin tool: trigger cycle
- `src/tools/rsi_status.ts` - Plugin tool: report status
- `src/tools/rsi_pull_signals.ts` - Plugin tool: pull health signals
- `tests/scheduler.test.ts` - 14 tests
- `tests/dry-run.test.ts` - 4 tests

### Modified Files
- `src/capability/rsi-capability.ts` - Scheduler integration
- `src/capability/types.ts` - Scheduler types
- `src/index.ts` - New exports
- `package.json` - 5.0.1 -> 5.1.0
- `CHANGELOG.md` - v5.1.0 entry

## Test Scope

### 1. Build Verification
- `npm run build` passes clean

### 2. Full Test Suite
- Run `npm test` and verify 137 pass, 0 failures
- Confirm no regressions vs v5.0.1 (119 existing tests still pass)

### 3. RSIScheduler Verification
- start() requires enabled=true (throws otherwise)
- stop() clears timer, status -> idle
- triggerNow() executes cycle and stores result
- Dry-run flag propagates to loop config during cycle
- Config restored after cycle (even on failure)
- getStatus() returns copy not reference
- Double start is idempotent

### 4. Dry-Run Mode Verification
- Dry-run produces proposals without applying
- triggerNow(dryRun=false) overrides scheduler default
- Config restored in finally block after failure

### 5. Plugin Tools Verification
- rsi_run_cycle: triggers cycle, returns result + scheduler state
- rsi_status: returns scheduler state + health snapshot
- rsi_pull_signals: returns health + analysis report

### 6. Regression Check
- All 119 v5.0.1 tests still pass
- No new dependencies added
- RSILoop source code unchanged (scheduler is wrapper only)

---

## Test Gate Document

After tests pass, write test-gate document to:
`.devclaw/test-gate-pipeline-20260809-rsi510.md`

## Acceptance Criteria

- [ ] `npm run build` passes
- [ ] All 137 tests pass, 0 failures
- [ ] RSIScheduler behavior verified
- [ ] Dry-run mode verified
- [ ] No regressions
- [ ] Test gate document written

## Output Document

Create response document in `inbox/inbox-results/` with:
- Completion status (PASS/FAIL)
- Test results summary
- Verification details
- Recommendation for release
