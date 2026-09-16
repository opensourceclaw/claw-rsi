# Task: claw-rsi v5.8.0 release

- **From**: Friday ｜ **Date**: 2026-09-14 ｜ **To**: Karen (ReleaseAgent)
- **Peter approval**: 2026-09-14 13:01（记录件 `inbox/inbox-plan/approval-v580-20260914.md`）
- **Tag 点**: `409ef6a`（bump；实现 `ccd64ec`）

## 步骤（notes-first 惯例）

1. 先创建 GH Release（tag v5.8.0, target 409ef6a），body 用下方 notes（**禁 --generate-notes 单独使用**）。
2. push tag v5.8.0 → 确认 release workflow 绿（publish 成功，real claw-mem 供给步骤就位）。
3. 发布后核验：`gh release view v5.8.0 --json body,isDraft`——body >500B 含 Highlights、CJK=0、draft=false；workflow log 确认 npm publish。
4. 回执 `inbox/inbox-results/`，本文件移 `processed/`。

## Release notes（英文，逐字使用）

---
## Release Highlights

claw-rsi v5.8.0 hardens the governance story: the harness's autonomy ceiling is now an explicit, machine-checked charter — **Governed L2**, with L3–L5 formally out of scope — backed by four measurement faces that make improvement quality honest, budgeted, and attributable.

### Charter: Governed L2 (T0)
- README `Governance Positioning` section + IDENTITY domain annotation: the L1–L5 autonomy ladder is explicit; L3–L5 boundary crossings require charter revision and an approval reference. A governance choice, not a capability gap.

### First-Divergence KPI Ledger (T1)
- Append-only divergence ledger records how each produced card was diagnosed (divergence-anchored vs clustering), with `computeFirstDivergenceKpi` aggregating root-cause hit rates. Zero denominator → `insufficient`, never a fake 0.
- `evaluateDiagnosisUpgrade` gates any future promotion of divergence-mode to default on four evidence conditions — **eligibility is judged, never enabled** (`DIAG_MODE_ENABLED` stays `false`).

### Headroom Closure Curve (T2)
- Per-category closure rate (Σavoided/Σhit) with four-state trend (`open` / `closing` / `capped` / `insufficient`) and persisted snapshots for curve extraction.

### Acceptance Budget & Anti-Masquerade (T3)
- Acceptance-cost ledger (cycles/attempts locally measurable; tokens/wallClock only via host write-back, never fabricated). Rising cost with stagnant closure flags categories into `pendingReview`; missing data never masquerades as stagnation.

### Autonomy Annotations (T4)
- `assertAutonomyLevel` fail-closed validation: out-of-ceiling levels rejected; L3–L5 targets require an approval reference, preserved verbatim for audit.

### Cross-Repo Integrity Lock
- Vendored snapshot of claw-mem's injection contract (v7.8.0) with source-lock tests — drift on either side turns CI red, symmetric with claw-mem's rsi-side lock.

**Compatibility**: card production behavior unchanged (ledger only records); 369 tests green; `tsc` clean.

**Full Changelog**: https://github.com/opensourceclaw/claw-rsi/compare/v5.7.0...v5.8.0
---
