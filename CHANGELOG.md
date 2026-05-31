# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [2.0.0] - 2026-05-31

### Added

- **Auto-Fix Engine** (`evolution/`): 4 new modules for self-improvement:
  - `ProposalGenerator`: Generate improvement proposals from health scores with configurable maxN, improvementFactor, minPotential
  - `ProposalValidator`: Three-gate validation (Safety, Plausibility, Governance/claw-gov L1-L6)
  - `AutoRollback`: Baseline snapshot tracking + regression detection (5% threshold)
  - `AuditLineage`: Full proposal lifecycle tracking (generate→validate→apply→rollback)
- **Neoclaw Bridge** (`cortex/neoclaw_bridge.ts`): Typed Failure Signal integration with neoclaw v5.2.0 FailureClassifier
- **Evolution stage**: RSILoop now has an "evolve" stage after the classic O-A-M-V cycle
- **EvoProposal types**: First-class proposal types with targetModule, action, risk, rationale

### Tests

- 83 vitest tests across 5 test files (26 new for evolution, 4 for neoclaw bridge)

### Dependencies

- Added `neoclaw` as optional peer dependency (graceful fallback)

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
