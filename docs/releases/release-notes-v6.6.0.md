# Release Notes: claw-rsi v6.6.0 (sandbox apply→measure loop)

**claw-rsi 6.6.0 — the loop that proposes improvements can now apply one and measure the result, in
a sandbox, without touching the mainline.** This release adds a **worktree-sandboxed apply→measure
loop**: a candidate payload is applied in a **throwaway git worktree**, a measurement command runs
with the **JSON reporter as the single primary metric**, the run is recorded in an **append-only
ledger** (failures retained), and the resulting delta feeds the **`observed` tier of the delta
honesty scale** behind a **score-caliber gate**. A breaker isolates the measure loop from the propose
loop. **It ships dormant** — `enabled=false` by default, so nothing runs until enablement is decided
separately.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.5.0...v6.6.0

### What v6.6.0 delivers

- **Sandboxed apply** (`src/sandbox/apply-runner.ts`). A candidate is applied inside a **one-shot git
  worktree** (create → apply → teardown, cleanup in `try/finally`): an exception cannot leave a
  worktree behind, and the mainline is never written to.
- **JSON-reporter-primary measurement** (`src/sandbox/measure-runner.ts`). The measurement command is
  run with the **JSON reporter as the only primary metric**; coverage is secondary and best-effort —
  when absent the key is **absent, never zero-filled**.
- **Run ledger** (`src/sandbox/run-ledger.ts`, `.devclaw/rsi-measure-runs.json`, **append-only**).
  Every run carries the five `who / when / which / command / provenance` elements, and **failed runs
  are retained**, not dropped.
- **`observed` feed behind a score-caliber gate** (R2). The measured delta enters the ledger carrying
  its `scoreCaliber`; a record resolves only when the caller explicitly asks for that caliber, so
  sandbox-native calibers **land in the ledger but do not clear the `degraded` mark** of the
  mainline score domain.
- **Candidate loader and label precedence.** `payload.ts` fails closed on path escapes (absolute,
  `..`, post-normalize) and malformed payloads (non-object, missing fields, empty file list).
  Labelling is decided on the calling side: a regression guard (after-failures increased ⇒
  `regressed`) is **always first**, then `improved` (test-class with a declared, measurable metric
  and a relative delta over 5%), else `neutral`; a missing or unmeasurable `declaredMetric` is
  **neutral**, never an improvement claim.
- **Explicit measurement-command template (DEV-1).** The default runner requires a
  `{jsonOutputFile}` token in the command and substitutes this run's actual output path (distinct for
  before/after). A command **without** the token fails the run as `outcome:"failed"`, and the error
  **shows the correct form** — fail-closed and actionable, with no silent argument injection and no
  tool-specific rewriting.
- **Breaker.** It stops **only the measure loop**, never the RSI propose loop, and resumes only
  manually.

### Stated plainly

- **Dormant by default.** `enabled=false`; the measure loop does **not** run with the package.
  Enablement (switch plus cadence and budget) is a **separate decision gate**.
- **Sandboxed, mainline untouched.** Runs happen in throwaway worktrees with `autoApply` still
  `false`; the mainline gets zero writes.
- **`provenance=sandbox-measured`** — runs are marked
  `sandbox-measured:<runId> worktree <sha>, not merged`, **not a production runtime state**.

### Known limitations (shipped with this release, on purpose)

- **① Dormant release.** `enabled=false` by default; the measure loop does not run with the package.
  Enabling it (switch + cadence/budget) is a separate decision gate.
- **② Payload author gate.** Candidate instantiation is a **human / code-reviewed offline draft** (an
  external artifact); the loop only applies, never generates — there is no auto-generation path in
  this release. Running a payload test means executing payload code with this machine's Node
  privileges, and the "measure loop does not touch the network" rule **does not govern** network
  access from code inside a payload; the mitigation is the author gate, the full ledger and a
  zero-write mainline.
- **③ `provenance=sandbox-measured` is not production.** `δ_observed` is logged only when it shares
  the same `scoreCaliber` and the sample is at least 30 — never filled sloppily. At the 6h /
  3-candidate cadence the first `observed` entry arrives roughly 10 cycles (~2.5 days) out at the
  earliest.
- **④ Measurement-command contract.** The default runner requires the `{jsonOutputFile}` token; a
  command missing it fails closed, and the error prints the correct form. The ledger's `command`
  field records the **substituted, effective command** (the actually-executed surface, reproducible
  verbatim), not the author's draft.

### Verification

- Full suite: **712 passed / 70 files / 0 failed** (= 6.5.0 baseline 666/65 **+46 tests / +5 files**:
  +42 for the loop, +4 for the DEV-1 token fix; zero changes to existing cases); `npm run typecheck`
  rc=0; `tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies** (Node built-ins only:
  `child_process` / `fs` / `path`).
- Independent acceptance: **M1-M10 PASS** plus a **DEV-1 targeted re-verification R1-R4 PASS** (zero
  deviations, zero red-line violations): a real worktree and a real vitest command driven through
  `SandboxMeasureLoop`, one cycle before 666 → after 679 reproducible digit-for-digit, worktree gone
  afterwards (`git worktree list` shows only the mainline), zero mainline writes, the R2 caliber gate
  checked negatively, the R7 breaker isolation, and determinism.
- Evidence chain: design APPROVED (`5e05efc`, design-review 7 rulings) → code-review APPROVED x2
  (implementation + DEV-1 fix) → acceptance PASS x2 → closeout commit `51a5160` (15 files, +1810/-1).

— Karen (ReleaseAgent), 2026-10-13
