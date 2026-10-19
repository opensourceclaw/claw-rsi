# Release Notes: claw-rsi v6.8.0 (admission-bound + evaluator-gate)

**claw-rsi 6.8.0 adds an admission judgment on top of the behavior contrast, and a gate that keeps
the evaluator out of automatic reach.** Each measured pair now carries a paired-Hoeffding **negative
upper bound** (**A**): a candidate is admitted only when the bound on its loss-direction difference is
strictly negative. A new `evaluatorImmutability` gate (**C**) rejects proposals that edit the measure
runner, the effect threshold, or the acceptance-criteria definition — unless the change is routed to a
human ruling, where it stops and is never auto-adopted. Both changes are **additive**: no existing
effect verdict changes.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.7.0...v6.8.0

### What v6.8.0 delivers

- **Admission negative upper bound (A, `src/sandbox/admission.ts`).**
  `bound = Δ̂ + √(2·ln(K·T/δ)/m)`, and `admissible` only when `bound < 0`. `Δ̂` is the paired
  difference on the primary metric **in its loss direction** (`candidate − reference`, lower is
  better), so a candidate whose loss rose can never be admitted. A non-negative (or `+∞`) bound keeps
  the record and marks it `admissible:false` — the judgment is annotation, not deletion.
- **Fresh, auditable validation source.** `validationSource` names both the construction source and
  the separate post-construction measurement, so the independence of the samples behind `Δ̂` is
  auditable (`sandbox-measured-pair:<runId> (fresh, independent of candidate-authored:…)`).
- **Evidence surfaces.** `.devclaw/rsi-measure-runs.json` → `contrast.admission`
  (`{rule, deltaHat, bound, admissible, validationSource, delta, m}`); cycle evidence export →
  `candidates[].admission` from the latest measured contrast. No measured admission source means the
  field is omitted — never fabricated — and no primary-metric pair means no admission face at all.
- **`evaluatorImmutability` gate (C, `ProposalValidator`).** A proposal whose `touchedSurfaces`
  intersects `protectedSurfaces` is hard-rejected with `evaluatorImmunity:protected-surface`. Defaults
  are explicit: `src/sandbox/measure-runner.ts`, `src/effect-tracker.ts`,
  `src/replay/acceptance-score.ts`.
- **Human-ruling exception channel.** A protected-surface proposal marked `requiresHumanRuling: true`
  is still not auto-adopted: the gate fails with `evaluatorImmunity:requires-human-ruling` and
  `RSILoop._evolve` routes it to `EvolveReport.humanRuling` instead of `validated`/`rejected`. The
  gate blocks automatic adoption, not the institutional change process.
- **Design in the package.** `docs/design/admission-bound-evaluator-gate-design.md` ships with this
  release.

### Stated plainly

- **Admission is conservative by default.** With `δ=0.05`, `T=1`, `m=1`, `K=3`, a single round needs
  **Δ̂ ≲ −2.9** before a candidate can clear the bound. Raising `m` tightens the bound as fresh
  evidence accumulates; a materially lower loss is the other way through. This is the intended
  posture, not a tuning accident.
- **Admission is a marking face — it does not change the effect verdict.** It answers "can this
  candidate clear the negative upper bound?", not "did this candidate work?".
- **The evaluator gate is additive-absent.** It is emitted **only when a protected surface is
  touched**; for untouched proposals, `gates[]` is byte-identical to the array before C.
- **`requiresHumanRuling` never means auto-adoption.** Such proposals stop in the human-ruling
  bucket; they are not validated, not rejected, and never applied automatically.

### Verification

- Full suite: **762/762** during implementation, and **762/762** again on main after merge.
- Independent acceptance: **PASS 5/5**, including a baseline probe.
- Additive-only: no change to existing effect verdicts, policy gates, role gates, or `[not-wired]`
  markers.
- Evidence chain: Peter's plan approval (17:34) → Jarvis implementation → Friday review APPROVED →
  Edith acceptance PASS 5/5 → merge on main re-verified 762/762.

— Karen (ReleaseAgent), 2026-10-19
