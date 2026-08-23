# Task A: claw-rsi pi_plugin/index.ts

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-08-22
**Stage**: code
**SubStage**: implementation
**Priority**: High
**PipelineId**: pipeline-20260822-rsi-pi-adapter
**Project**: claw-rsi

---

## Task

Create `pi_plugin/index.ts` — 3 AgentTool definitions for pi agent runtime.

## Input Files

Read for reference:
- `claw-mem/pi_plugin/index.ts` (AgentTool pattern template)
- `claw-cog/pi_plugin/index.ts` (cog pattern, similar structure)
- `claw-rsi/inbox/inbox-code/processed/pipeline-20260822-rsi-pi-adapter.md` (original task spec)

## Output

Create one file: `pi_plugin/index.ts`

3 tools: rsi_run_cycle, rsi_status, rsi_pull_signals

## Key API findings (from previous Jarvis analysis):

1. rsi is `"type": "module"` → use dynamic `await import()` + try/catch, NOT require()
2. `Observer` is exported from `../src/observer.js` (NOT from rsi_loop)
3. Do NOT use barrel import from `../src` — cascade failure on missing modules. Import each module from its specific path.
4. `src/cortex/neoclaw_bridge.ts` source is MISSING (only .d.ts). rsi_pull_signals must gracefully degrade → `{ available: false }`
5. AgentTool execute params are `unknown` → cast when accessing properties like `dryRun`
6. `run` helper: `details: {} as T` to avoid generic constraint conflict

## Verification

- `npx tsc --noEmit -p tsconfig.pi.json` passes
- Write reply to `inbox/inbox-results/task-a-pi-plugin-index-complete.md`

## Forbidden

- Do not modify package.json (that's Task B)
- Do not modify any other files
