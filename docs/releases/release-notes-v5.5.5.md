# claw-rsi v5.5.5

## Release Highlights

v5.5.5 removes the dangling `neoclaw_bridge` re-export from the package entry (`src/index.ts`), fixing issue #1: top-level `import ... from "claw-rsi"` failed at module load with module-not-found, because `dist/index.js` still carried `export { NeoclawBridge } from "./cortex/neoclaw_bridge.js"` while the implementation had been removed back in v4.1.0 — only an orphan hand-written declaration (and stale compiled artifacts that never reached the tarball) remained. The declaration and its `.gitignore` negation are deleted; a clean rebuild ships `dist/index.js` with 71 exports and zero references to the absent module. Top-level import was verified against the packed tarball, and stale `dist/cortex/neoclaw_bridge.*` artifacts were purged from the package.

Both plugin entry surfaces were aligned on the project's existing graceful-degradation pattern: the openclaw plugin entry (`claw_rsi_plugin/`) previously imported the bridge statically — which would have thrown on tool invocation once the re-export was gone — and now, like the pi adapter entry, resolves it via a variable-path dynamic import (so type-checkers never resolve the intentionally absent module). `rsi_pull_signals` returns `{ available: false, message: "neoclaw is not available — bridge degraded" }` instead of throwing.

## Compatibility

- Zero runtime dependency changes; no new export subpaths; API surface unchanged for consumers (the re-export only ever broke module load — nothing imported `NeoclawBridge` successfully from the published package)
- Patch fix: version 5.5.4 → 5.5.5 across package.json and both openclaw plugin manifests
- 245 tests / 30 files passed, `tsc` clean

**Full Changelog**: https://github.com/opensourceclaw/claw-rsi/compare/v5.5.4...v5.5.5
