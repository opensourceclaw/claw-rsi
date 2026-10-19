# Admission Bound + Evaluator Gate (Harness-RSI 2610.18813, plan A+C)

**Date**: 2026-10-19 ｜ **Baseline**: v6.7.0 (`ffe04a7`, probe-contrast merged)
**Source plan**: `inbox/plan-draft-claw-rsi-admission-bound-evaluator-gate-20261019.md` (Peter approved 17:34)

Both changes are additive. A adds a marking face; C adds a rejection gate. Neither
changes an existing effect verdict, policy gate, role gate, or `[not-wired]` marker.

## A — Admission judgment (`paired-hoeffding`)

The sandbox measure loop already produces a paired behavior contrast (`probe-contrast P1`).
On top of that record, each measured pair now carries an admission judgment:

```
bound = Δ̂ + √( 2 · ln(K·T / δ) / m )

admissible ⇔ bound < 0
```

`Δ̂` is the paired difference on the primary metric **in its loss direction**
(`candidate − reference`, lower is better). A candidate whose loss rose can never
be admitted. A non-negative (or `+∞`) bound ⇒ `admissible:false`; the record is
retained and only annotated.

### Freshness (plan A.2)

The validation samples backing `Δ̂` are the post-construction sandbox pair — a
measurement run separate from where the candidate was authored. The contrast's
`admission.validationSource` names both sides so the independence assumption is
auditable:

```
sandbox-measured-pair:<runId> (fresh, independent of candidate-authored:<authoredBy>:<proposalId>)
```

### Config (`MeasureLoopConfig.admission`, all defaults conservative)

| Field | Meaning | Default |
|---|---|---|
| `delta` | δ, failure-probability budget | `0.05` |
| `candidatesPerCycle` | K, per-round candidate cap | `maxCandidatesPerCycle` (3) |
| `rounds` | T, horizon in rounds | `1` |
| `validationSamples` | m, fresh samples backing Δ̂ | `1` |
| `primaryMetric` | metric Δ̂ is computed on (loss direction) | `failed` |

With the defaults, Δ̂ must be below ≈ −2.86 before a candidate can be admitted —
the plan's conservative posture. Raising `validationSamples` tightens the bound as
more fresh evidence accumulates.

### Evidence surfaces

- `rsi-measure-runs.json` → `contrast.admission`:
  `{ rule, deltaHat, bound, admissible, validationSource, delta, m }`.
- Cycle evidence export (when `candidateEvidence` is on) → `candidates[].admission`
  from the latest measured contrast for that proposal. Omitted when no measured
  admission source exists (never fabricated).
- No primary-metric pair ⇒ no admission face on the record.

## C — `evaluatorImmutability` gate

`ProposalValidator` hard-rejects a proposal that edits the evaluator itself —
the measure runner, the effect-tracker threshold, or the acceptance-criteria
definition:

- detection: `proposal.touchedSurfaces` intersects `protectedSurfaces`
  (exact or path-prefix match);
- rejection reason: `evaluatorImmunity:protected-surface`;
- the gate result is emitted **only when a protected surface is touched**, so
  untouched proposals keep the exact pre-C `gates[]` array.

### Protected surfaces (`ValidatorConfig.protectedSurfaces`)

Defaults (explicit, reviewable):

```
src/sandbox/measure-runner.ts
src/effect-tracker.ts
src/replay/acceptance-score.ts
```

### Exception channel (`requiresHumanRuling`)

A protected-surface proposal marked `requiresHumanRuling: true` is still not
auto-adopted: the gate fails with `evaluatorImmunity:requires-human-ruling` and
`RSILoop._evolve` routes it to `EvolveReport.humanRuling` instead of
`validated`/`rejected`. It stops at the human ruling surface; the gate blocks
automatic adoption, not the institutional change process.
