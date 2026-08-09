# Architecture Design: claw-rsi v5.1.0

**Version**: v5.1.0
**Date**: 2026-08-09

## Component Changes / 组件变更

### NEW: src/scheduler.ts
- RSIScheduler class: interval-based cycle trigger
- SchedulerConfig: intervalMs, dryRun, maxProposals, enabled
- SchedulerState: status, lastRun, lastRunAt, nextRunAt
- Methods: start(), stop(), triggerNow(), getStatus(), updateConfig()

### MODIFY: src/capability/rsi-capability.ts
- Add RSIScheduler instance
- Expose scheduler controls via capability interface
- Add getScheduledStatus() method

### MODIFY: src/capability/types.ts
- Add SchedulerConfig, SchedulerState types
- Add scheduler methods to IRSICapability interface

### NEW: src/tools/rsi_run_cycle.ts
- DevClaw plugin tool: triggers RSI cycle
- Supports dryRun parameter
- Returns RSICycleResult

### NEW: src/tools/rsi_status.ts
- DevClaw plugin tool: reports scheduler + loop status
- Returns SchedulerState + last cycle summary

### NEW: src/tools/rsi_pull_signals.ts
- DevClaw plugin tool: pulls health metrics
- Returns HealthSnapshot

### MODIFY: src/index.ts
- Export RSIScheduler, SchedulerConfig, SchedulerState

## Interface Definitions / 接口定义

```typescript
interface SchedulerConfig {
  intervalMs: number;       // default: 6h
  dryRun: boolean;          // default: true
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
  start(): void;
  stop(): void;
  triggerNow(dryRun?: boolean): Promise<RSICycleResult>;
  getStatus(): SchedulerState;
  updateConfig(partial: Partial<SchedulerConfig>): void;
}
```

## Risk Assessment / 风险评估

### Risk 1: RSI cycle produces no proposals (empty cycle)
- **Impact**: Low - scheduler continues, no harm
- **Mitigation**: Log empty cycles, track consecutive empties as health indicator

### Risk 2: Scheduler runs during active development
- **Impact**: Medium - could interfere with manual testing
- **Mitigation**: Default enabled=false, dryRun=true; explicit start required

### Risk 3: timer leaks in Node.js
- **Impact**: Low - Node.js handles setInterval well
- **Mitigation**: stop() clears timer, dispose() pattern in capability layer
