# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [4.1.0] - 2026-06-19

### Added
- PatternQueryAPI: Express REST API for pattern queries (7 endpoints)
  - `src/api/server.ts` — HTTP server with `PatternQueryAPI` class
  - `src/api/routes.ts` — REST routes with error handling
- PatternStore: SQLite persistence for mined patterns
  - `src/store/pattern_store.ts` — CRUD + aggregation + cross-domain storage
- CrossDomainPatterns: cross-project pattern recognition via Jaccard similarity
  - `src/cortex/cross_domain.ts` — keyword extraction + similarity matching
- CLI: `rsi serve [port]` command to start PatternQueryAPI

## [3.0.1] - 2026-06-19

### Fixed
- ESM/CommonJS compatibility: removed stale CommonJS `.js` build artifacts from `src/`
  (conflicted with `"type": "module"` in package.json)
- Added missing `memCacheSizeCollector` export in `mem_collectors.ts`
- Fixed test assertion in `tests/evolution.test.ts` (message text mismatch)

## [3.0.0] - 2026-05-31

### Added

- **Pattern Evolution** (`evolution/`): 4 new modules for pattern learning:
  - `PatternMiner`: Extract coding patterns from execution trajectories (5 extractors: api_usage, architecture, code_style, error_recovery, config_pattern)
  - `PatternMerger`: Jaccard similarity dedup (threshold 0.7), frequency merging, pattern generalization
  - `CrossProjectValidator`: Multi-project verification gate (≥2 projects required)
  - `PatternLibrary`: mine→merge→validate→store pipeline with type/confidence queries and auto-trim (max 100)
- **ExecutionTrajectory types**: Structured trajectory format with commands, files, errors, config changes

### Tests

- 101 vitest tests across 6 test files (18 new for pattern evolution)

### Dependencies

- Zero external npm dependencies (pure heuristic algorithms)

## [2.0.0] - 2026-05-31
