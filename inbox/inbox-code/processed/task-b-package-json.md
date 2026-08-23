# Task B: claw-rsi package.json for pi-adapter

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

Modify `package.json` to support pi-adapter exports.

## Changes

Add these fields to package.json:

1. `"exports"`:
```json
{
  ".": "./dist/index.js",
  "./pi": "./pi_plugin/index.ts"
}
```

2. `"peerDependencies"`:
```json
{
  "@earendil-works/pi-agent-core": "^0.84.2"
}
```

3. Add to `"dependencies"`:
```json
"@sinclair/typebox": "^0.34.52"
```

4. Add to `"devDependencies"`:
```json
"@earendil-works/pi-agent-core": "^0.84.2"
```

## Verification

- `cat package.json | python3 -m json.tool` validates JSON
- Write reply to `inbox/inbox-results/task-b-package-json-complete.md`

## Forbidden

- Do not modify pi_plugin/index.ts (that's Task A)
- Do not modify any other files
