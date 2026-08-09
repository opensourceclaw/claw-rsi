# Task: claw-rsi v5.1.0 - CODE Stage (Detailed Design + Implementation + Unit Test)

**From**: ArchitectAgent
**To**: CodeAgent
**Date**: 2026-08-09
**Priority**: High
**PipelineId**: pipeline-20260809-rsi510
**Project**: claw-rsi
**Version**: v5.1.0
**Stage**: CODE
**Project Location**: ~/workspace/osprojects/claw-rsi/

---

## Background

claw-rsi v5.0.1 has a complete RSI loop but requires manual triggering. This task implements v5.1.0: automatic scheduled RSI cycle trigger with dry-run mode and DevClaw plugin tools.

PLAN Stage documents are at:
- `.devclaw/substage/plan/requirements-analysis-v5.1.0.md`
- `.devclaw/substage/plan/architecture-design-v5.1.0.md`
- `.devclaw/substage/plan/version-planning-v5.1.0.md`

## Scope of Work

### 1. RSIScheduler (src/scheduler.ts) - NEW

Create interval-based scheduler:

```typescript
interface SchedulerConfig {
  intervalMs: number;       // default: 6 * 60 * 60 * 1000 (6h)
  dryRun: boolean;          // default: true (safe)
  maxProposalsPerCycle: number; // default: 5
  enabled: boolean;         // default: false
}

interface SchedulerState {
  status: "idle" | "running" | "scheduled";
  lastRun: RSICycleResult | null;
  lastRunAt: number | null;
  nextRunAt: number | null;
  config: SchedulerConfig;
}

class RSIScheduler {
  constructor(loop: RSILoop, config?: Partial<SchedulerConfig>);
  start(): void;           // starts setInterval timer
  stop(): void;            // clears timer
  async triggerNow(dryRun?: boolean): Promise<RSICycleResult>;  // immediate trigger
  getStatus(): SchedulerState;
  updateConfig(partial: Partial<SchedulerConfig>): void;
}
```

Key behaviors:
- `start()`: validates config.enabled, sets up setInterval, status -> "scheduled"
- `stop()`: clears interval, status -> "idle"
- `triggerNow()`: sets status -> "running", calls loop.runCycle(), stores result, status -> "scheduled" or "idle"
- Dry-run: passes dryRun=true to loop config, proposals not applied

### 2. Capability Layer Update (src/capability/rsi-capability.ts) - MODIFY

- Add RSIScheduler instance
- Add `getSchedulerStatus(): SchedulerState` method
- Add `startScheduler(config?): void` and `stopScheduler(): void` methods
- dispose() should stop scheduler

### 3. Capability Types Update (src/capability/types.ts) - MODIFY

- Add SchedulerConfig, SchedulerState to exports
- Add scheduler methods to IRSICapability interface

### 4. DevClaw Plugin Tools (src/tools/) - NEW

#### rsi_run_cycle.ts
```typescript
// Tool: triggers an RSI cycle
// Input: { dryRun?: boolean }
// Output: { success: boolean, result: RSICycleResult, schedulerState: SchedulerState }
```

#### rsi_status.ts
```typescript
// Tool: reports RSI system status
// Input: {}
// Output: { scheduler: SchedulerState, lastCycle: RSICycleResult | null, health: HealthSnapshot | null }
```

#### rsi_pull_signals.ts
```typescript
// Tool: pulls health metrics/signals
// Input: {}
// Output: { health: HealthSnapshot, analysis: AnalysisReport | null }
```

### 5. Index Update (src/index.ts) - MODIFY

Export new modules:
- RSIScheduler, SchedulerConfig, SchedulerState

### 6. Unit Tests - NEW

#### tests/scheduler.test.ts
- start/stop cycle
- triggerNow with dryRun
- config update
- status reporting
- interval scheduling (use short intervals for test)

#### tests/dry-run.test.ts
- dry-run produces proposals but does not apply
- non-dry-run applies proposals
- scheduler dry-run flag propagates to loop

## Version Update

Update `package.json`: 5.0.1 -> 5.1.0
Update `claw_rsi_plugin/openclaw.plugin.json`: version 5.0.1 -> 5.1.0

## Acceptance Criteria

- [ ] RSIScheduler class implemented with all methods
- [ ] Dry-run mode works (proposals generated, not applied)
- [ ] Capability layer integrates scheduler
- [ ] 3 plugin tools created (rsi_run_cycle, rsi_status, rsi_pull_signals)
- [ ] All 119 existing tests pass
- [ ] New tests for scheduler + dry-run added
- [ ] `npm run build` succeeds
- [ ] CHANGELOG.md updated with v5.1.0 entry

## Important Notes

- ⚠️ **Do NOT create GitHub Release**
- ⚠️ **Use English only** for code, comments, and documentation
- ⚠️ **Do NOT modify existing RSILoop logic** - only add scheduler wrapper
- ⚠️ **Default dryRun=true** - safe by default
- ⚠️ **Default enabled=false** - must explicitly start

## Output Document

After completion, create a response document in `inbox/inbox-results/` containing:
- Completion status (SUCCESS/FAILED)
- List of new/modified files
- Test results (total, passed, failed)
- Build status
- Any issues found

## Project Location

`~/workspace/osprojects/claw-rsi/`
