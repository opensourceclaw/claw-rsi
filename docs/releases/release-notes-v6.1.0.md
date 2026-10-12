# Release Notes: claw-rsi v6.1.0 (E1)

**claw-rsi 6.1.0 — candidate evidence becomes a first-class record.** The cycle record could already
say *what was proposed*; it can now say **what was measured about each proposal**, in a fixed
six-tuple, with a no-fabrication rule that distinguishes "no source" from "recorded without a value".
The capability is **off by default**: with `candidateEvidence` unset, the emitted record is
byte-identical to 6.0.0. **Evidence you can read, and cannot accidentally invent.**

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0...v6.1.0

### What v6.1.0 delivers

- **Evidence six-tuple on the cycle record.** Each candidate row carries three always-present keys
  (`component`, `hypothesis`, `accepted`) and up to three optional ones (`diffRef`, `scoreDelta`,
  `costDelta`). Rows are assembled from all of `evolve.proposals` — not only the validated ones —
  so a rejected candidate is retained as **negative evidence** via `accepted: false`. When
  `evolve` is `null` or there are no proposals, the `candidates` key is omitted entirely.
- **No fabrication, field by field** (design §4, rulings #2/#4): a field with *no source* is
  **omitted**; a field with *a record but no value* is an **explicit `null` plus a warning**;
  `NaN`/`Infinity` map to `null`. A missing measurement is never filled with `0`.
- **Component taxonomy.** A 9-value closed whitelist (`ComponentTag`) with an `isComponentTag`
  guard and a total `TARGET_TO_COMPONENT` mapping (mem→memory, cog→context-management,
  rl→control-flow, harness|protocol→config). Both this mapping and `SCORE_DELTA_PRIMARY_KEYS` are
  declared **conservative defaults pending data backfill**, not calibrated thresholds.
- **Flag layering, byte-locked off-state.** `candidateEvidence` (default `false`) sits under the
  existing `evidenceExport` flag. Candidate-off output is deep-equal to the rc.3/6.0.0 lock
  (`tests/fixtures/rsi-cycle-minimal.json`, untouched — independently verified by acceptance);
  the on-state lock lives in `tests/fixtures/rsi-cycle-candidates.json`.
- **Interop tolerance.** A real-package smoke against `claw-graph` `importRunLedger` shows the
  additive top-level `candidates` key is **tolerated on import** (`status=imported`) and does not
  leak into run-root attributes.

### Version renumbering (registry note)

E1–E4 stay on the **6.x** line — **v6.1.0 / v6.2.0 / v6.3.0 / v6.4.0** (Peter, 2026-10-12).
`v7.0.0` is reserved for a future architecture-level change. Receipts written while this work was
still called "v7 E1" (`v7-e1` / `task-jarvis-v7e1-*`) map onto this 6.1.0 line; the schedule
document header carries the same note (`042e338`).

### Charter boundary (unchanged)

claw-rsi operates inside **governed Level-2 autonomy**: humans fix goals and success criteria; the
engine improves the *strategy* of exploration, never the improvement mechanism itself (the L5
boundary). E1 is **read-only with respect to candidate facts** — it observes `evolve` output and
tolerant-reads the history store; it does not write back candidate content, and it does not admit
anything. Evidence is an observation, never an admission.

### Stated plainly

- **Default off.** Unless a consumer sets `candidateEvidence: true`, nothing in the emitted record
  changes in this release; the six-tuple is an opt-in surface.
- **Conservative defaults.** The component mapping and score-delta key priority are declared
  defaults pending data; they are not claimed as tuned.
- **`null` vs omitted is deliberate**, not an inconsistency: no source means absent, a recorded
  record without a value means explicit `null` (with a warning) so a reader can tell the two apart.
- **The on-state fixture is a lock, not a promise** — it pins today's output shape so future
  changes are visible in review.

### Verification

- Full suite: **524 passed / 52 files / 0 failed**; `tsc --noEmit` rc=0; `npm run build` rc=0;
  **zero new dependencies** (assembly reuses the existing history store and evolution types).
- Independent acceptance: **8/8 PASS** (`inbox/inbox-results/task-edith-v7e1-acceptance-20261012.md`),
  including byte-lock verification that the rc.3 fixture was not touched, deep-equal on both
  flag states, and a real-package interop smoke `RESULT: PASS`.
- Evidence chain: design APPROVED (`0d942ad`, Friday design-review) → code-review APPROVED
  (`friday-codereview-v7e1-implement-20261012`) → acceptance 8/8 → release commit `12bbea0`.

— Karen (ReleaseAgent), 2026-10-12
