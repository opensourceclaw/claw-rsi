# PLAN Stage: claw-rsi v5.1.0 - Automatic RSI Cycle Trigger

**Pipeline**: pipeline-20260809-rsi510
**Version**: v5.1.0
**Date**: 2026-08-09
**Author**: ArchitectAgent
**Stage**: PLAN
**Project**: claw-rsi
**Project Location**: ~/workspace/osprojects/claw-rsi/

---

## 1. Problem Statement / 问题背景

claw-rsi v5.0.1 has a complete RSI loop implementation (Observe -> Analyze -> Propose -> Verify -> Evolve) but cycles can only be triggered manually. There is no scheduler, no automatic trigger, and no integration with DevClaw's heartbeat system.

This means the RSI engine is "built but not ignited" - it never runs on its own.

## 2. User Stories / 用户故事

### US-1: Scheduled Auto-Trigger
As a system operator, I want RSI cycles to run automatically on a configurable schedule, so that the system continuously self-evaluates without manual intervention.

### US-2: Dry-Run Mode
As a developer, I want to preview what an RSI cycle would propose without applying changes, so that I can review proposals before they affect the system.

### US-3: DevClaw Heartbeat Integration
As ArchitectAgent, I want the RSI cycle to be triggerable via DevClaw heartbeat, so that RSI runs are coordinated with the pipeline governance system.

### US-4: Status Reporting
As a system operator, I want to check RSI scheduler status (last run, next run, results), so that I can monitor the self-improvement system's health.

## 3. Acceptance Criteria / 验收标准

- [ ] RSIScheduler class with configurable interval (default: 6h)
- [ ] start()/stop() methods for scheduler control
- [ ] Dry-run mode: proposals generated but not applied
- [ ] DevClaw heartbeat trigger integration (via inbox or cron)
- [ ] rsi_status tool reports scheduler state (idle/running/last-result)
- [ ] rsi_run_cycle tool supports dryRun parameter
- [ ] All 119 existing tests pass + new tests for scheduler
- [ ] `npm run build` succeeds
- [ ] CHANGELOG updated

## 4. Architecture Design / 架构设计

### Component Overview

```
claw-rsi v5.1.0
├── src/
│   ├── scheduler.ts          # NEW: RSIScheduler - interval-based trigger
│   ├── rsi_loop.ts           # EXISTING: Core loop (no changes)
│   ├── capability/
│   │   ├── rsi-capability.ts # MODIFY: Add scheduler integration
│   │   └── types.ts          # MODIFY: Add scheduler types
│   ├── tools/
│   │   ├── rsi_run_cycle.ts  # NEW: DevClaw plugin tool
│   │   ├── rsi_status.ts     # NEW: DevClaw plugin tool
│   │   └── rsi_pull_signals.ts # NEW: DevClaw plugin tool
│   └── index.ts              # MODIFY: Export new modules
├── tests/
│   ├── scheduler.test.ts     # NEW
│   └── dry-run.test.ts       # NEW
```

### RSIScheduler Design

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
  start(): void;
  stop(): void;
  triggerNow(dryRun?: boolean): Promise<RSICycleResult>;
  getStatus(): SchedulerState;
  updateConfig(partial: Partial<SchedulerConfig>): void;
}
```

### DevClaw Integration

The scheduler can be triggered by:
1. **Internal timer** (setInterval) - self-contained
2. **DevClaw heartbeat** - via `rsi_run_cycle` tool call from heartbeat
3. **Manual** - via CLI or tool call

### Data Flow

```
Heartbeat/Timer -> RSIScheduler.triggerNow()
  -> RSILoop.runCycle() with dryRun flag
    -> Observer.collect()
    -> Analyzer.analyze()
    -> Proposer.propose()
    -> Verifier.verify()
    -> (if !dryRun) Evolution.evolve()
  -> Store result in SchedulerState.lastRun
  -> Report to governance (via inbox-governance/)
```

## 5. Version Update

`package.json`: 5.0.1 -> 5.1.0

## 6. Pipeline Plan (9-Stage)

| Stage | SubStages | Owner | Artifacts |
|-------|----------|-------|-----------|
| PLAN | requirements, architecture, version-planning | ArchitectAgent | This document |
| CODE | detailed-design, design-review, implementation, code-review, unit-test | CodeAgent | Source + tests |
| BUILD | build-compile | ArchitectAgent | dist_ts/ |
| TEST | testing, e2e-scenarios, performance-test, acceptance | TestAgent | Test report |
| RELEASE | release, git-commit, release-approval, github-release, npm-publish | ArchitectAgent + Peter | Release commit |
| DEPLOY | deploy, deploy-verify | ArchitectAgent | Deploy report |
| OPERATE | operate, health-check, metrics-collect | ArchitectAgent | Operate report |
| OBSERVE | observe, metrics-collection, feedback | ArchitectAgent | Feedback report |
| GOVERN | govern, rsi-trigger, audit | ArchitectAgent | Governance audit |

### Key Decision: Stage 6-9 Real Execution

For the first time, DEPLOY through GOVERN will have real tasks:
- **DEPLOY**: Deploy claw-rsi v5.1.0 as OpenClaw plugin (local install)
- **OPERATE**: Verify plugin loads, scheduler starts, health check passes
- **OBSERVE**: Run one RSI cycle, collect metrics, gather feedback
- **GOVERN**: Audit the cycle results, trigger RSI improvement proposal

---

## Gate Checklist

- [x] plan-approval-gate: This document serves as plan approval
- [x] requirements-review-gate: Requirements doc with 3 sections (Problem, Stories, Acceptance)
- [x] architecture-review-gate: Architecture design with component changes, interfaces, risk assessment
