# claw-rsi Performance Baseline

> Generated: 2026-08-20 · macOS Darwin 20.6.0 · Node v22.23.1
> Run: `node scripts/perf-baseline.mjs`

## Paths measured

1. **Plugin cold load** — require(compiled `openclaw_plugin/index.js`) + `register(api)` (10 subprocess samples)
2. **Tool calls** — `rsi_status` (200) + `rsi_run_cycle` dryRun (20 in-process samples)

## Numbers

| Path | n | mean (ms) | p95 (ms) | p99 (ms) | min (ms) | max (ms) |
|------|---|-----------|----------|----------|----------|----------|
| pluginColdLoad | 10 | 114.209 | 143.413 | 143.413 | — | — |
| rsi_status | 200 | 488.376 | 520.038 | 684.140 | — | — |
| rsi_run_cycle (dryRun) | 20 | 481.794 | 505.692 | 510.917 | — | — |

## Method notes

- `openclaw_plugin/` is gitignored and not in `tsconfig include`; the script
  compiles it with `npx tsc` into `.perf-tmp/` (cleaned up after run).
- The repo package.json is `"type": "module"`, so the script copies `dist_ts/`
  into `.perf-tmp/` with its own `"type": "commonjs"` override — CJS `require()`
  of the compiled output fails under the repo root's ESM scope otherwise.
- `rsi_status` / `rsi_run_cycle` are heavy by design: they pull cross-module
  signals (mem/cog/rl collectors + neoclaw bridge) and aggregate per call.
- Baseline date: 2026-08-20 (MDT B-ALL-3).

---

## v6 anchors (rc.3, 2026-09-20, after the openclaw 2026.9.2 + family catch-up upgrades)

> Run: `npm run build && node scripts/perf-baseline.mjs` · macOS Darwin 20.6.0 · Node v22.23.1 · darwin/x64 · 4 cpus

| Path | n | mean (ms) | p95 (ms) | p99 (ms) | min (ms) | max (ms) |
|------|---|-----------|----------|----------|----------|----------|
| policyFourPieceEval (`evaluatePolicyChange`, rc.1 surface) | 50 | 0.229 | 0.567 | 1.839 | 0.092 | 1.839 |
| cycleEvidence.buildCycleRecord (rc.2 surface) | 50 | 0.148 | 0.359 | 0.435 | 0.093 | 0.435 |
| cycleEvidence.exportCycleEvidence (rc.2; incl. file+state write and the graph self-verify attempt) | 50 | 3.026 | 6.577 | 14.704 | 1.438 | 14.704 |

P3 (record-only, NON-CI): `importRunLedger` real-package segment in
`scripts/evidence-interop-smoke.mjs` — **3.696 ms** for the single-cycle record
(`inbox-results/evidence-interop-smoke-20260920-rc3.txt`). No threshold by design.

### Legacy anchors — comparison gap (recorded plainly)

The three 2026-08-20 anchors are **unmeasurable in the current tree**: their
harness face (`openclaw_plugin/` — gitignored legacy dir + its `dist_ts/`
runtime layout) was retired by the v6 plugin migration. The stale
`claw_rsi_plugin/dist` artifact is deliberately not used as a stand-in (it
would report numbers unrelated to the recorded baseline). The perf script now
skips these sections with a notice. Consequence for the roadmap acceptance
"性能基线不劣化": the comparison basis is recorded as a **gap** rather than a
number; rc.3's performance evidence is the v6 anchors above plus this honest
note. Rebuilding a comparable legacy-face harness is a GA-prerequisite
candidate (or a follow-up version item) — flagged, not silently dropped.

### Judgement caliber (rc.3)

- New anchors have no prior values — first measurement **is** the baseline.
- Exported-cycle write path is filesystem-bound; p99 spread reflects disk/fs
  variance on a 4-cpu runner.
- Environments must match before comparing future runs (platform / arch /
  Node / cpu count as recorded above).
