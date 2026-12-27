# claw-rsi v5.7.0 Release Notes — Root-Cause Diagnostics and Dual-Side Experience

**Release Date:** 2026-09-14
**Type:** Minor (feature) release

---

## Overview

v5.6.0 could tell that a run had failed and label the failure with a metric-threshold template.
v5.7.0 adds the missing half: a **comparison against a reference trajectory** that answers *where*
the run first stopped resembling one that passed, plus the machinery to keep that comparison
honest, bounded and safely degradable — and a second experience channel that captures what worked
rather than only what broke.

**Honest boundary, stated up front:** this release delivers **state-level first-divergence** —
"which step first differs" — not full root-cause attribution. "Why it differs" would require
token-level trajectory persistence, which the host does not currently store; that is recorded as an
open cross-repo proposal, not claimed here. The evidence vocabulary is drawn from HarnessEvolve
(reference-trace comparison), MUSE (layered experience distillation), Metan (fixed operators,
convergence depth) and Era of Experience (the six-dimension vector). The mechanisms are borrowed;
none of those works' figures are asserted here, and no calibrated numbers are presented.

## What's New

- **Reference-trace comparison (`src/diagnostics/trace_compare.ts`)**
  - `rebuildTrace` lifts a pipeline-state substage history into a run trace (steps, timestamps,
    gate outcomes), anchoring provenance to the substage reports. If the state surface is missing
    it returns null and **never synthesizes steps**; the outcome is passed through by the caller —
    rsi does not judge its own success.
  - `findFirstDivergence` aligns the run against a fixed registry order (source-locked against
    claw-graph's evidence bundle) and reports the first of three divergence classes: a missing
    step, a differing gate outcome, or a differing order. Isomorphic traces return an honest null.
  - Two semantics are deliberate and test-locked: the divergence timestamp is taken from whichever
    side actually has the diverging step (it is a step-name fact, not a node fact), and a gate
    difference requires **both** sides to carry a gate value — a one-sided absence is *unknown*,
    not a difference.
  - The generated root-cause trigger is upgraded from a bare threshold template to a context
    sentence naming the diverging step and the reference run — worded so that it states
    state-level first-divergence and does not overclaim.
- **Two gates around the diagnostic mode**
  - A quality gate rejects leaks by assertion and truncates inflated output while preserving the
    divergence neighbourhood, marking the cut explicitly.
  - A performance gate is **off by default**; it activates only when a held-out evaluation (a
    deterministic, seeded hold-out) shows no regression in error-avoidance, and never without a
    baseline.
  - Degradation stays on the main path: an absent reference emits a warning marker, and v5.6.0's
    pattern extraction is untouched — not even its imports change.
- **Success-strategy cards (`src/diagnostics/success_strategy.ts`)** — the second experience
  channel captures what a passing run did, as a card whose shape matches the claw-mem strategy
  contract field-for-field with provenance stamped from the producing run. A **dual evidence gate**
  means a card is only produced when the run was approved *and* its report carries steps; anything
  else yields nothing rather than a plausible guess. Card production is capped per cycle with error
  cards taking priority, so successes fill the remaining slots rather than crowding out failures.
- **Six-dimension acceptance gate (`src/diagnostics/discipline.ts`)** — verification demands all
  six dimensions be present, each either a value or an explicit `insufficient`; a missing key is a
  rejection, while `insufficient` across every dimension is a legitimate outcome. The gate is
  cross-locked against the memory-side lifecycle fields so the two sides cannot drift silently.
- **Operator discipline and convergence halt** — the operator set is pinned by version and content
  hash, and an integrity failure is **fail-closed**: it can only be admitted through an explicit
  constitution approval reference (an empty reference is not an exemption), with changed files
  recorded; refreshing the baseline is the follow-up of that approval, so the path cannot deadlock.
  A convergence check pauses scheduling after consecutive rounds produce no effective output,
  reports the last effective round, and resumes naturally when new signal arrives — depth is
  determined by the work, not by a preset round count.

## Compatibility

Additive. The frozen surfaces — analysis, reflection, proposal and verification operators, and
v5.6.0's pattern extraction — are untouched; the existing suite passes unmodified. No sibling
repository's code was changed: the memory-side contract is consumed as a frozen signature, with
the matching half of the source lock landing on the memory side.

## Tests

Full suite 349 passing across 34 files at release time (30 new), with the operator and extraction
frozen surfaces covered by unmodified existing tests, plus a version-consistency test asserting the
six version sites agree and verified to fail under a deliberate perturbation.

---
