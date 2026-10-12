# Release Notes: claw-rsi v6.4.0 (E4) — E-line complete

**claw-rsi 6.4.0 — the engine can now say what looks safe to remove, and it says it without
removing anything.** Structure-pruning lands as a **report plane only**: a pure function suggests
component-level prunes with self-contained audit rows, and the loop's apply step stays a no-op.
Directed exploration is linked to it in the right order — **exploration first, pruning second** —
so a stagnant search widens before it narrows. The capability is **off by default**: with
`structuralPruning` unset, the emitted report is byte-identical to 6.3.0. **A suggestion you can
read, and cannot act on by accident.** This release also closes the E-line: **E1–E4 are delivered
as v6.1.0–v6.4.0**.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.3.0...v6.4.0

### What v6.4.0 delivers

- **Structure-pruning suggestions (report plane only).** `evaluatePruning` is a pure function that
  emits structured suggestions on `EvolveReport` / `CycleRecord` (`pruningSuggestions`). There is
  **no auto-delete execution path anywhere in the repo**: the apply step is still a v0.1 no-op, and
  the suggestions have **no consumer** — they are set and exported, nothing more.
- **Conservative eligibility.** A target is only suggestion-eligible when it has **at least 3
  effective effect records** in the window and **zero positive gain**. Fewer than 3 records ⇒
  `insufficient-samples` (no suggestion); **zero** effect records ⇒ `null` (deliberately routed to
  the E2 exploration reserve instead, a symmetric discipline); any positive gain — `effect ===
  "improved"` or a primary-key delta above ε — **blocks** pruning. One sign of gain is enough to
  hold off.
- **Exploration-before-pruning.** The exploration-reserve set reuses E2's `isStagnant`; targets in
  that set have their pruning suggestions marked `suppressed` (and `suppressed ⇒ null`). The two
  mechanisms hedge each other: widen first, narrow later.
- **Self-contained audit rows.** Each suggestion carries
  `{target, component, window{sampleCount,minSamples,windowSize}, evidenceRefs, gainSummary}` —
  `evidenceRefs` holds **real record ids** and `component` is `TARGET_TO_COMPONENT[target]`, so no
  component-level aggregate is invented.
- **Export face.** The suggestions are exported under the same rule as E2's rejections — the
  evidence-surface keys share the export switch (`candidateEvidence` **and** `structuralPruning`).

### The E-line, complete (E1–E4 → v6.1.0–v6.4.0)

- **Four phases delivered**: E1 evidence six-tuple (**v6.1.0**) → E2 annealed edit budget + leakage
  critic (**v6.2.0**) → E3 selection-side gates × ModularRSI domainGuard (**v6.3.0**) → E4
  structure-pruning suggestions + directed-exploration deepening (**v6.4.0**, this release).
- **Shared discipline, checked per phase**: per-release feature flags (default off); a
  **byte-locked off-state golden chain** (rc.3 → v6.1.0 → v6.2.0 → v6.3.0 → v6.4.0); gates and
  critics are **read-only** (GAI); **zero new dependencies**; thresholds declared as **conservative
  defaults pending data backfill**.
- **`v7.0.0` stays reserved** (version renumbering note, `042e338`) — only a future
  architecture-level change takes the 7.x line.

### Stated plainly

- **Default off, byte-locked.** With `structuralPruning` unset there is no `pruningSuggestions` key
  and `gates[]` is exactly three gates — the emitted report is byte-identical to 6.3.0. Relative to
  `26fb9fb`: the E1 fixtures and `package.json`/lock show 0 diff.
- **Report plane only — and that is the point.** Nothing in this release removes anything. The
  suggestions exist so a human/reviewer can see them; acting on them is a separate, later decision.
- **Conservative constants, pending data.** `PRUNE_WINDOW=10`, `PRUNE_MIN_SAMPLES=3`,
  `PRUNE_GAIN_EPS=0.0` are declared defaults, not tuned thresholds (the count-based window matches
  the E2 `isStagnant` precedent).
- **`null` is meaningful.** Zero effect records yields no suggestion and hands the target to the
  exploration reserve — absence of evidence is not evidence for pruning.
- **A registered scope reduction.** "Reverse exploration priority" is **not implemented**: pruning
  marks targets that have records but no gain, and those are not in the zero-record reserve set, so
  wiring it would touch E2-delivered code (a cross-phase change) for a value that T3 has no data
  for. It is registered to be activated by a small ruling if the stagnation/pruning pattern shows
  up in T3 data; it is not a criterion gap, since the suppression rule is independently implemented
  and verifiable.

### Verification

- Full suite: **626 passed / 61 files / 0 failed** (= 6.3.0 baseline 599 + 27 new); `tsc --noEmit`
  rc=0; `npm run build` rc=0; **zero new dependencies**.
- Independent acceptance: **7/7 PASS** (`inbox/inbox-results/task-edith-v640e4-acceptance-20261012.md`),
  including 12 self-built probes (12/12), a no-execution-path check, and git evidence of a byte-lock
  against `26fb9fb`.
- Evidence chain: design APPROVED (`d41d709`, Friday design-review, 7 rulings) → code-review APPROVED
  (`friday-codereview-v640e4-implement-20261012`, 5 implementation-note rulings confirmed) →
  acceptance 7/7 → release commit `df081d3`.

— Karen (ReleaseAgent), 2026-10-12
