## [5.5.5] - 2026-09-06

### Fixed

- **发布包 dangling re-export 修复**（issue #1）：删除 `src/index.ts` 中 `export { NeoclawBridge } from "./cortex/neoclaw_bridge.js"` 残留（实现自 v4.1.0 已移除，仅剩手写 .d.ts 与陈旧编译产物）——顶层 `import ... from "claw-rsi"` 运行时 module-not-found。孤儿声明 `src/cortex/neoclaw_bridge.d.ts` 与其 .gitignore 例外一并移除；claw_rsi_plugin 与 pi_plugin 两侧插件入口改用既有优雅降级模式（变量路径动态 import），`rsi_pull_signals` 在桥缺失时返回 `{ available: false }` 而非抛错。

## [5.5.4] - 2026-08-30

### Changed

- **依赖声明清理**：`claw-mem` 从 `file:../claw-mem` 转 `npm:@opensourceclaw/claw-mem@^7.4.2`（registry 化，对齐 claw-cog/claw-ctx 模式）；`neoclaw` 从 `file:../../neoclaw` 删除，转为 optional peerDependencies（`>=6.20.0`，`peerDependenciesMeta.optional`），消费者不再被连带拉取本地文件依赖。

## [5.5.0] - 2026-08-23

### Added

- **`rsi_run_cycle` 可选参数 `includeProposals`**（`pi_plugin/`）: `true` 时透出完整 `proposals` 数组（`ImprovementProposal[]`，含 id/domain/riskLevel/description），供消费方（如 matrix-pi 决策循环）做真实提案归一化；缺省/`false` 返回形状零变化。新增 `tests/pi-run-cycle-include-proposals.test.ts` 4 用例。

## [5.4.0] - 2026-08-22

### Added

- **pi agent adapter** (`pi_plugin/`): tools wrapped as pi `AgentTool` definitions（TypeBox schema），`package.json` exports `./pi`，`tsconfig.pi.json` 隔离类型检查。依赖 `@earendil-works/pi-agent-core >= 0.84.2`（peer），`@sinclair/typebox`（dev）。

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [5.3.0] - 2026-08-09

### Added
- **HistoryStore**: Unified persistent store queryable by module/action/risk/effect/status/time
- **PatternAnalyzer**: Action effectiveness, module hotspots, recurring issues, category correlations
- **SuccessRateStats**: Success rate by targetModule/action/risk/pairs + ROI ranking
- **RLFeedback**: claw-rl learning signals (positive/negative/neutral) from history
- Scheduler auto-records proposals to HistoryStore + rsi_status includes historySummary

### Changed
- 161 -> 186 tests (25 new), package.json: 5.2.0 -> 5.3.0

## [5.2.0] - 2026-08-09

### Added

- **EffectTracker** (`src/effect-tracker.ts`): Before/after metrics recording with automatic effect classification
  - `storePending()`/`recordAfter()`: Capture and compare metrics snapshots
  - Effect classification: >5% gain = improved, >5% drop = regressed, otherwise neutral
  - Persistence to `.devclaw/rsi-effects.json` with load support
- **ProposalScorer** (`src/proposal-scorer.ts`): Proposal scoring by impact × effort × risk
  - impact: gap between currentValue and expectedValue
  - effort: based on EvoAction (tune=easy, replace=hard)
  - risk: based on EvoRisk (low=0.9, medium=0.5, high=0.2)
- **ProposalQueue** (`src/proposal-queue.ts`): Proposal lifecycle management
  - Status: pending → approved → applied → verified / rejected / rolled_back
  - `next()` returns highest-scored approved proposal
  - Full status filtering via `getAll(status?)`
- **Scheduler Effect Tracking**: triggerNow() captures before/after health snapshots for applied proposals
- **rsi_status tool**: Now includes effect tracking summary

### Changed

- `RSIScheduler.getStatus()` now includes `effects: EffectSummary`
- `RSIScheduler` constructor accepts optional `Observer` parameter
- `package.json`: 5.1.0 -> 5.2.0
- Plugin manifests: 5.1.0 -> 5.2.0

### Test Results

- Build: Clean
- Tests: 161 passed (137 existing + 24 new)

## [5.1.0] - 2026-08-09

### Added

- **RSIScheduler** (`src/scheduler.ts`): Automatic scheduled RSI cycle trigger with interval-based execution
  - Configurable interval (default: 6h), dry-run mode (default: true), max proposals per cycle (default: 5)
  - `start()`/`stop()`: Manage scheduled execution
  - `triggerNow()`: Immediate cycle trigger with optional dry-run override
  - `updateConfig()`: Runtime configuration changes
  - `getStatus()`: Full state reporting (status, lastRun, nextRun, config)
- **3 DevClaw Plugin Tools**:
  - `rsi_run_cycle`: Trigger an RSI cycle with dry-run support
  - `rsi_status`: Report scheduler state, last cycle, and health snapshot
  - `rsi_pull_signals`: Pull health metrics and analysis report
- **Capability Layer**: RSICapability integrates scheduler with start/stop/status methods

### Changed

- `RSICapability` now creates RSIScheduler automatically
- Capability interface (`IRSICapability`) includes scheduler methods
- `package.json`: 5.0.1 -> 5.1.0
- Plugin manifest: 5.0.1 -> 5.1.0

### Test Results

- Build: Clean
- Tests: 137 passed (119 existing + 18 new)

## [5.0.1] - 2026-08-05

### Fixed

- Plugin manifest: version sync 3.0.0 -> 5.0.1
- Plugin manifest: activation.onStartup set to true
- Plugin manifest: added rsi_status tool to contracts
- package.json version: 5.0.0 -> 5.0.1

## [5.0.0] - 2026-06-20

### Added

- **IRSICapability**: DevClaw capability layer migration (`src/capability/`)
  - `IRSICapability` interface with `runCycle()`, `getStatus()`, `pullSignals()`
  - `RSICapability` implementation wrapping RSILoop
- **DevClaw inbox protocol**: project-level inbox structure
- **Governance collectors**: `gov_collectors.ts` for claw-gov metrics

### Changed

- **BREAKING**: Migrated to DevClaw Plugin Tool architecture
- Plugin manifest format updated to OpenClaw standard
- CLI entry point updated for DevClaw integration

### Tests

- 119 tests across 15 test files

## [4.2.0] - 2026-06-19

### Changed

- **BREAKING**: Removed REST API (PatternQueryAPI) - returned to pure component approach
- Removed `src/api/` (server.ts, routes.ts, index.ts)
- Removed `src/store/pattern_store.ts`
- Removed `src/cortex/cross_domain.ts`
- Removed express dependency
- Removed CLI --serve command
- Removed neoclaw_bridge (incorrect dependency direction)

### Note

claw-rsi now returns to pure component/library approach.
neoclaw/devclaw/deepclaw should import claw-rsi directly.

## [4.1.0] - 2026-06-19

### Added

- PatternQueryAPI: Express REST API for pattern queries (7 endpoints)
- PatternStore: JSON file storage for mined patterns (using claw-mem)
- CrossDomainPatterns: cross-project pattern recognition via Jaccard similarity
- CLI: `rsi serve [port]` command to start PatternQueryAPI

### Changed

- *Reverted in v4.2.0*

## [4.0.6] - 2026-06-19

### Fixed

- RSI data collection fixes

## [4.0.5] - 2026-06-19

### Added

- neoclaw collectors

## [4.0.4] - 2026-06-19

### Added

- eva, obs, link, net collectors

## [4.0.3] - 2026-06-19

### Added

- sec + gov collectors

## [4.0.2] - 2026-06-19

### Added

- ctx_collectors for claw-ctx

## [4.0.1] - 2026-06-19

### Fixed

- ESM fix build

## [4.0.0] - 2026-06-08

### Changed

- **Major**: Migrated from CommonJS to ES Modules
- Added `"type": "module"` to package.json
- Compatible with devclaw ESM ecosystem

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
