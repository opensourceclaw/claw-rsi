# Task: claw-rsi v5.0.1 — Plugin Manifest Completion + Version Sync

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-08-05
**Priority**: High
**PipelineId**: pipeline-20260805-claw-rsi-v501
**Project**: claw-rsi
**Version**: v5.0.1
**Stage**: CODE
**SubStage**: implementation

---

## Background

Gateway diagnostics show claw-rsi plugin NOT loaded by OpenClaw. Issues found:
1. `claw_rsi_plugin/openclaw.plugin.json` is incomplete: has id/version/contracts but missing name, description, activation, configSchema, kind, entry
2. **Version mismatch**: manifest says `3.0.0`, package.json says `5.0.0`
3. Diagnostic: `claw-rsi: plugin must declare contracts.tools for: rsi_status` — `rsi_status` tool missing from contracts.tools (currently only rsi_run_cycle, rsi_pull_signals)

## Scope

1. **Complete `claw_rsi_plugin/openclaw.plugin.json`**:
   - `name`, `description` (English)
   - `version`: 5.0.1 (sync with package.json 5.0.1)
   - `activation`: { "onStartup": true }
   - `configSchema`: minimal object schema (follow claw-rl pattern)
   - `kind`: rsi / learning (match existing usage)
   - `contracts.tools`: add `rsi_status` → [rsi_run_cycle, rsi_pull_signals, rsi_status]
   - `entry`: point to compiled entry (dist) matching claw-rl pattern
2. **Version sync**: package.json → 5.0.1, manifest → 5.0.1, CHANGELOG entry
3. **Verify entry export**: `claw_rsi_plugin/index.ts` → `src/index.ts` plugin object has `register(api)` (line 60) — ensure protocol-compliant exports
4. **Build**: compile TS to dist

## Acceptance Criteria

- [ ] `openclaw plugins doctor` shows claw-rsi loaded (no validation error, no contracts diagnostic)
- [ ] Version consistent: package.json = manifest = 5.0.1
- [ ] npm run build passes
- [ ] No naming violations

## Output

Reply to `inbox/inbox-results/` with: `pipeline-20260805-claw-rsi-v501-complete.md`

## Project Location

`/Users/liantian/workspace/osprojects/claw-rsi/`
