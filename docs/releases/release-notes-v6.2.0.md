# Release Notes: claw-rsi v6.2.0 (E2)

**claw-rsi 6.2.0 — the proposal side gains two regularization disciplines.** The engine already
decided *what to try*; it can now also **shrink how many edits it tries** as the horizon advances
(annealed edit budget) and **refuse benchmark-bound or lazy-mechanism proposals before any scoring
happens** (pre-scoring leakage critic). Both capabilities are **off by default**: with
`annealingBudget` and `leakageCritic` unset, the emitted report is byte-identical to 6.1.0.
**Fewer edits over time, and no proposal that only games the measurement.**

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.1.0...v6.2.0

### What v6.2.0 delivers

- **Annealed edit budget.** `annealingBudget(t, bMax, bMin, horizon)` is a pure cosine curve
  `b_t = b_min + 0.5·(b_max−b_min)·(1+cos(π·min(t,T)/T))`, so `t=0 ⇒ b_max`, `t=T ⇒ b_min`,
  `t>T` holds `b_min`, and the curve is monotonically non-increasing on `[0,T]` (with a defensive
  `b_min` for `horizon ≤ 0`). The per-round edit count is `effectiveN = min(maxN, floor(b_t))` —
  **the existing `maxN` stays a hard upper bound** and is never relaxed. `t` comes from a monotonic
  round counter fed by `_evolve`.
- **Stagnation reserve (RRSI supplement 4).** `isStagnant(recentProgress, w, δ)` is true when the
  last `w` rounds all progressed within the noise band; **insufficient data (fewer than `w` rounds)
  is `false` — stagnation is never fabricated.** When stagnant (and the flag on), a
  `floor(b_t·exploreReserve)` slice of `effectiveN` is reserved for **unexplored targets**. This is
  **selection-face protection only**: it prioritises unexplored targets *inside the natural candidate
  pool* and **does not synthesize candidates without a source** (unused slots are simply not spent
  this round). Reserved candidates still pass the critic and the three existing gates.
- **Pre-scoring leakage critic.** A fourth gate, ordered **first** in `gates[]` so it runs before any
  scoring. Two structural rule families: **A — benchmark-specific content** (the proposal's
  `rationale`/`title` binds a specific benchmark or held-out set rather than a general mechanism,
  via a marker list) ⇒ `leakage:benchmark-specific`; **B — lazy mechanism**
  (`action ∈ {disable, remove}`) ⇒ `leakage:lazy-mechanism`. The critic is **fail-open**: it rejects
  only on an explicit structural match and otherwise lets the proposal through; and it is
  **read-only** — it never rewrites the candidate it evaluates.
- **Structured rejection reasons.** Rejections land as self-contained rows
  (`{proposalId, component, hypothesis, gate, reason}`, gate/reason from the first failing gate) on
  `EvolveReport.rejections`, and surface on the cycle record as the additive top-level `rejections`
  key — gated by the same `candidateEvidence` flag and omitted entirely when empty. **The E1
  six-tuple is untouched: six fields, unchanged.**
- **Interop tolerance.** A real `claw-graph` `importRunLedger` smoke shows the additive `rejections`
  key is **tolerated on import**; it does not leak into run-root attributes.

### Stated plainly

- **Default off, byte-locked.** With both flags unset, `gates[]` is exactly the 6.1.0 three-gate
  array and the budget path is the existing `maxN` path — no branch enters the new code. The E1
  fixtures (`rsi-cycle-minimal.json`, `rsi-cycle-candidates.json`) were not touched (independently
  verified by acceptance).
- **Conservative constants, pending data.** `b_max=3`, `b_min=1`, `T=20`, `w=3`, `δ=0.02`,
  `exploreReserve=0.2` are declared defaults, not tuned thresholds.
- **The reserve is inert at the default constants.** With `b_max=3` and `exploreReserve=0.2`,
  `floor(3·0.2)=0`, so stagnation reserving does not trigger at defaults — the capability is in the
  library, the constant is what wakes it. This is the direct arithmetic consequence of the approved
  formula, recorded in review, not a defect.
- **Fail-open is deliberate.** A critic that guessed would fabricate accusations; this one matches
  explicit structure only. The marker list is a minimal conservative start — it does **not**
  currently catch a *named* benchmark (a recorded follow-up for the data-backfill round, not a
  surprise).
- **Scope honesty.** E2 shrinks proposal *volume* and pre-filters proposals; it does **not** touch
  the scoring or selection kernel (that is E3).

### Verification

- Full suite: **565 passed / 55 files / 0 failed**; `tsc --noEmit` rc=0; `npm run build` rc=0;
  **zero new dependencies** (`package.json` / lock: 0-line diff); 41 new cases green.
- Independent acceptance: **8/8 PASS** (`inbox/inbox-results/task-edith-v620e2-acceptance-20261012.md`),
  including OFF/OFF byte-lock deep-equal to 6.1.0 and git evidence that the E1 fixtures were untouched.
- Evidence chain: design APPROVED (`8f2e854`, Friday design-review, 7 rulings) → code-review APPROVED
  (`friday-codereview-v620e2-implement-20261012`) → acceptance 8/8 → release commit `6639267`.

— Karen (ReleaseAgent), 2026-10-12
