# Deploy Report: claw-rsi v5.1.0

**Date**: 2026-08-09
**Status**: success
**PipelineId**: pipeline-20260809-rsi510

## Deploy Method
- npm link (local install, global symlink)
- claw-rsi@5.1.0 -> ~/workspace/osprojects/claw-rsi

## Smoke Test Results
- RSIScheduler: loaded (function)
- RSICapability: loaded (function)
- Capability instance: name=rsi, version=5.1.0
- Scheduler status: { status: "idle", dryRun: true, enabled: false, intervalMs: 21600000 }
- Result: PASS

## Verification
- Module loads without error
- Scheduler defaults safe (dryRun=true, enabled=false)
- Capability layer functional
