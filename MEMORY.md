# MEMORY.md — Claw RSI Module

<!-- Core Memory - Permanent Storage -->

## Project Role
OpenClaw recursive self-improvement subsystem: observe → analyze → propose → verify loop (rsi-execute / rsi-propose / pattern-mine / evolution-cycle / health-check).

## Key Decision Records
- v5.3.0 (2026-08-20): published to GitHub Packages (@opensourceclaw/claw-rsi)
- T40 (2026-08-21): CI injects NODE_AUTH_TOKEN (repo-level PACKAGES_TOKEN; the org secret has an abnormal value for private repos); after npm ci, rm -rf node_modules/neoclaw (ext-collectors tests expect the module to be unavailable)
- manifest contracts.tools declares 2 tools (rsi_run_cycle / rsi_status) —— on 2026-09-17, ADR-205 removed rsi_pull_signals while eliminating the upward dependency on neoclaw (pi side + OpenClaw side)
- 2026-08-21: plugin version drift fix claw_rsi_plugin 3.0.0 → 5.3.0 (T42)

## To Do / Completed
- [x] v5.3.0 release + CI all green + contracts.tools alignment
- [x] neoclaw file: dependency vs. CI stub contradiction —— eradicated on 2026-09-17 (ADR-205 task: the file: dependency was already removed in v5.8.1; ci/stubs/neoclaw and the three workflow copy steps are cleared by this task; `rm -rf node_modules/neoclaw` is retained as a precondition for the ext-collectors degrade assertion)
- [x] v6.0.0-beta.1 Replay Substrate design + implementation (2026-09-17): design APPROVED (10/10 verified + C-1/2/3); implemented `src/replay/` (five-point decision registry/annotator/coverage CLI) + `HistoryRecord.trajectory?` additive; 396/396 green (369 baseline unchanged + 27 new); real-sample CLI output `coverage: 0` (honest — the five-point policy values were not persisted in v5.3.0); **code-review APPROVED (10/10 verified, M-1/M-2 closed)**. Key: the `typecheck` script already includes `typecheck:replay-guards` (additive type-guard compile gate); `replay:coverage` = `node dist/replay/coverage-cli.js`

## Research Inputs (2026-09-23)
- Method-side design constraints from the three RSI papers (GAI 2609.13406 / RRSI 2609.24972 / ModularRSI 2609.14857) have been recorded: `docs/roadmaps/rsi-research-input-2026-09-three-papers.md`. Currently forward-looking input (v7+), activated when devclaw v10.4 enables constrained evolution. Evaluation-side absorption is in devclaw v10.2 T2a/T2b.
- 2026-09-23 addendum: engine-side constraints from the fourth/fifth papers (SIFT 2609.19526 / RSIAgent 2609.15364) have been appended to this document (signal layering/BT rank/single-scalar warning; failure trichotomy/memory conditioning/breadth-before-depth ordering). The evaluation side remains in devclaw v10.2.
