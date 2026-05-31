# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [1.0.0] - 2026-05-31

### Added

- **Cross-module health dashboard**: Collect health metrics from claw-mem (hit rate, cache, health), claw-cog (confidence, calibration, temporal), and claw-rl (training progress, reward weight)
- **RSILoop**: Complete Observe → Analyze → Propose → Verify cycle with configurable dry-run mode
- **Observer**: Pluggable metric collectors with error isolation and graceful degradation
- **Analyzer**: Severity-based findings (critical/warning/info) with custom thresholds
- **Proposer**: Domain-based improvement proposals with max-N constraint
- **Verifier**: Three-gate validation (safety, risk, plausibility)
- **Failure Aggregator** (`cortex/failure_aggregator.ts`): Cross-session failure pattern aggregation by type, frequency ranking, and trend analysis
- **Improvement Scorer** (`cortex/improvement_scorer.ts`): Per-module improvement potential scoring with trend-aware priority ranking
- **CLI** (`rsi status`, `rsi cycle`, `rsi help`): Standalone health dashboard
- **OpenClaw plugin**: `rsi_run_cycle` and `rsi_status` tools, 100% TypeScript native (no Python subprocess)

### Tests

- 50 vitest tests across 3 test files, all passing

### Dependencies

- Zero external npm dependencies (stdlib only)
- Graceful bridge to claw-mem, claw-cog, claw-rl (all optional, fallback to 0.5)
