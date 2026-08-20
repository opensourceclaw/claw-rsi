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
