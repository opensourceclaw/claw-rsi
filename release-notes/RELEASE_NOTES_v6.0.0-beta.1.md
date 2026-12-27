## Release Highlights

**claw-rsi v6.0.0-beta.1 — the Replay Substrate.** The first release of the v6 line ships the schema
and record face for decision-point replay: a decision trajectory model, an additive trajectory
schema, and a coverage report. It is a foundation release, and the boundaries below are part of the
release, not footnotes.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v5.8.1...v6.0.0-beta.1

### What this release is

- **Decision trajectory + coverage schema.** Records gain a trajectory face that names the decision
  points a run passed through, and a coverage report that states which of them are recorded.
- **Replayability annotations.** Each decision point carries the reason it is (or is not) observable
  from recorded data, so an absent value is distinguishable from a value that was never captured.

### Boundary 1 — scope: schema and record face only

This release delivers **no strategy evaluation of any kind**. Nothing in it scores, ranks, selects,
or recommends a strategy. The deliverable is the substrate a later version can evaluate against:
what a decision point is, what gets recorded, and what coverage means.

### Boundary 2 — honesty: historical samples report `coverage: 0`

On existing archived history the coverage output is **`coverage: 0`**. That is the **truthful
result, not a defect**: the five policy values that the coverage face is looking for were never
persisted on the v5.3.0 field face, so there is nothing in those records to observe. The report says
so instead of inferring a value that was never recorded.

### Boundary 3 — replayability boundary

The simulator covers only the faces that can be **decided offline** from recorded data. Effects that
require a real run to become visible **must not be claimed as replayed** — the annotations exist to
make that distinction explicit rather than to paper over it.

### Boundary 4 — zero migration

The existing `HistoryRecord` shape (11 fields) is **unchanged**, and existing archives are **read
only — never rewritten**. New fields are additive; no consumer has to migrate.

### Boundary 5 — incidental: ADR-205 upward-dependency removal

Alongside the substrate, this release clears an architecture debt: the capability layer no longer
depends upward on the consuming layer. Both plugin faces and the CI stub are cleaned up, and the
plugin contract tool list drops from **3 to 2** (`rsi_pull_signals` removed — it existed to pull
typed failure signals from the consumer side, which is a capability-layer boundary violation).

### dist-tag

`6.0.0-beta.1` is a pre-release: it is published under the **`beta`** dist-tag and **`latest` is
untouched** (still `5.8.1`). Pre-release tags never take `latest`; the release workflow now derives
the dist-tag from the pre-release segment so this holds structurally rather than by convention.

### Verification

- Test suite green on the release commit: **40 files / 397 tests passed**, 0 failed; `tsc` clean.
- Published tarball: **129 files / 116.2 kB** (the replay face adds 12 build artifacts over the
  117-file baseline).
- Changes in this release: https://github.com/opensourceclaw/claw-rsi/compare/v5.8.1...v6.0.0-beta.1
