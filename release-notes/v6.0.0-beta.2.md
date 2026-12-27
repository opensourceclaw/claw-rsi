## Release Highlights

**claw-rsi v6.0.0-beta.2 — Offline Replay Evaluator.** beta.1 shipped the replay substrate (what a
decision point is, what gets recorded, what coverage means). This release adds the evaluator that
scores candidate strategies against that substrate: **on fixed history, offline, with no cost of its
own**. It is still a foundation release — the boundaries below are part of the release, not footnotes.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-beta.1...v6.0.0-beta.2

### What this release adds

- **Candidate scoring over fixed history.** Candidate strategies are scored against recorded runs and
  ranked into a report. `bestCandidateId` is a **report field** — the output of an evaluation, not an
  action taken.
- **Missing data is modelled explicitly.** Every term that cannot be computed from the records is
  reported as absent, and the report says which dimension was missing.

### Boundary 1 — scope: evaluation, and nothing else

This release scores candidates **only**. It performs **no strategy selection, no strategy rewriting,
and no deployment action**. Nothing in this release changes what the system does; the deliverable is a
score report over history.

### Boundary 2 — honesty: absence is reported, never filled in

When the data needed for a term is absent, the term is reported as absent rather than defaulted:

- cost data missing → **`cost: null`** together with **`missing: ["cost"]`** — it is **never filled
  with 0**, because 0 would assert "this cost nothing" when the truth is "this was not recorded";
- records whose `effect` is `null` are **excluded record by record**, not averaged in as zero;
- an empty denominator yields **`null`**, not a manufactured 0.

### Boundary 3 — the no-worse guarantee is definitionally true, not verified

Because the candidate set includes the strategy currently in use, "a candidate is never worse than
the incumbent" is a **trivial property of the definition** — it holds by construction. It is **not a
measured or validated guarantee**, and this release does not claim it as one.

### Boundary 4 — the beta coefficients are design constants, not measurements

The two weighting coefficients (**0.1** and **0.05**) are **explicit design constants**. They were not
calibrated from data. Under the host-tokens caliber in particular, **β₁ is not calibrated**, and the
report says so itself in its `caliberNote` rather than presenting the number as if it were fitted.

### Boundary 5 — replayability: 2 of 5 decision points

Only **two of the five** decision points are replayable in this release
(**proposal-selection** and **batch-parallelism**). For the other three, candidates score equally, and
the report states this explicitly through **`nonReplayableDimensions`**. This release does **not**
claim full replay coverage, and the equal scores in those dimensions are a boundary being reported, not
a tie being hidden.

### Boundary 6 — what a real sample actually produced

On the real sample used in the release evidence, the evaluator reported:

- **`quality: 0.333333`**
- **`cost: null`** (the cost term is truthfully absent — see Boundary 2)
- **`v: 0.383333`**

The cost term being `null` rather than a number is the intended outcome of Boundary 2, not a failure
of the run.

### dist-tag

`6.0.0-beta.2` is a pre-release: it is published under the **`beta`** dist-tag and **`latest` is
untouched** (still `5.8.1`). The release workflow derives the dist-tag from the pre-release segment, so
this holds structurally.

### Verification

- Test suite green on the release commit: **42 files / 419 tests passed**, 0 failed (the 397-test beta.1
  baseline is unchanged; 22 tests were added); `tsc` and the replay type-guard chain are clean.
- Published tarball: **122 files** (beta.1's 118 plus the four evaluator artifacts: `evaluator` and
  `evaluator-io`, `.js` + `.d.ts`) — measured on a clean checkout before release and matched by the
  release workflow's own count.
- Changes in this release: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-beta.1...v6.0.0-beta.2
