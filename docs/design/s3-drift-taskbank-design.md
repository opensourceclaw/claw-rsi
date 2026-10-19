# S3 — Timestamped Task Bank + Drift Detection + Admission Three Gates

**Date**: 2026-10-20 ｜ **Baseline**: v6.10.0
**Source**: roadmap S3 (`plan-draft-claw-rsi-L3-to-L4-roadmap-20261019.md`), RRSI §1.2, Life-Harness §1.3

## Wiring status (read this first)

**The three gates are a CAPABILITY FACE — `rsi_loop.ts` does not call them yet.**
Leakage screening, the stability floor and the cost gate ship with APIs and
tests, but they are not in the live admission pipeline. Wiring is pending the R7
closeout and must not be read as already executing.

The leakage screen is designed to run **before** `ProposalScorer`; that ordering
is a documented contract of `screenProposalsBeforeScoring()`, not yet a call site
in the loop.

## 1 — Timestamped task bank v1

`src/environment/task-bank.ts` — `JsonTaskBank implements TaskSupplyFace`.

- Record: `admittedAt`, optional `difficulty` (initial-measurement baseline),
  `regime`, `reveal`, `origin`.
- Store: `.devclaw/rsi-task-bank.json`, atomic temp+rename, tolerant reads.
- Temporal-reveal gate: with `notBefore`, only tasks whose reveal stamp exists
  and is `<= notBefore` are returned; a task without a stamp is excluded.
- Cold start: no baseline ⇒ no `difficulty` key (never fabricated).

## 2 — Drift detection (read-only)

- `src/diagnostics/trajectory_monitor.ts`: repeat / stagnation / budget signals
  from an existing trace. Pure read — never writes the ledger or changes a
  measurement.
- `src/diagnostics/behavior_drift.ts`: per-regime consecutive windows; a signal
  fires on a success-rate shift at/above the threshold **or** a dominant success
  pattern change. Deterministic and sorted.
- Signals ride the evidence export as `driftSignals` (additive; absent/empty ⇒
  key omitted, byte-identical exports).

## 3 — Admission three gates (capability face)

### Leakage screen (pre-scorer)

`src/evolution/leakage_critic.ts`: benchmark/task/session/run-specific markers
flag a candidate before scoring. Flagged candidates are retained for audit —
never silently dropped.

### Stability floor

`src/sandbox/stability.ts`: repeated measurements (`MeasureSpec.repeats > 1`,
supported by both environments) yield per-metric samples; δ_observed is the
half-quantile band (default p95), aggregation is the median, and admission
requires `ΔS >= −δ_observed`. Fewer than two repeats is an explicit
`cold-start` with δ unknown.

### Cost gate

`src/environment/cost-gate.ts`: `ΔCost <= β0 + β1·max(ΔS, 0)`. Evaluation is
pure; `calibrateCostBeta()` derives a conservative envelope from measured pairs.
The default admission path remains `DISABLED_COST_GATE`; enabling a calibrated
gate needs separate approval.

## Red lines

- autonomyLevel stays L1–L2; no autonomy field anywhere.
- Drift detection is read-only and does not alter verdicts.
- Leakage hits are flagged, not silently discarded.
- All new surfaces are additive; absent/empty sources omit their keys.
- The meta-policy gate (`evaluatePolicyChange`) is untouched; the stability
  floor is implemented as an admission-side pure function. If Friday intends it
  inside the meta-policy decision table, that is a separate change (the table is
  golden-locked).
