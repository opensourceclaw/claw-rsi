# Release Notes: claw-rsi v6.13.0 (Mem-RSI: SIM attempt triplet)

**claw-rsi 6.13.0 closes the Mem-RSI loop by writing the prediction/backfill triplet
onto claw-mem's pre-existing card attempts.** Before this release the RSI loop could
propose and verify improvements, and claw-mem (v7.11+) already stored pre-registered
predictions — but nothing connected them: `recordCardAttempt` / `backfillCardAttempt`
had **zero call sites in claw-rsi**. v6.13.0 adds the missing wire and, critically, the
guard that stops evaluation noise from being archived as gain.

**claw-mem is unchanged by this release** (zero modifications; ticket boundary held).
Both changes are **additive**: `simAttempts` defaults to **off**.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.12.0...v6.13.0

### What v6.13.0 delivers

- **`AttemptSink` write/read face (`src/error-pattern-sink.ts`).** `recordAttempt` /
  `backfillAttempt` / `getAttemptStats` delegate to claw-mem's v7.11+ card attempts
  through the established `ErrorPatternSink` direct-connect (`getMemoryManager()`).
  No card-storage logic is duplicated. On a pre-v7.11 claw-mem the face degrades to
  `{ ok:false, reason:"unsupported" }` rather than throwing.

- **claw-rsi-side attempt ledger (`src/attempt-ledger.ts`).** `.devclaw/rsi-card-attempts.jsonl`
  carries what claw-mem's schema cannot: `evaluationRounds`, `baselineFlipRate`,
  `regressedIds`. Append-only, immutable completions, no after-the-fact predictions
  (completing without a recorded prediction is rejected).

- **Honest-backfill gate (arXiv 2611.39847 countermeasures).** `backfilled:true` reaches
  claw-mem **only** when both hold:
  - **≥2 evaluation rounds agree** on fixed/missed (evaluation feedback is unstable —
    at least half of accepted single-step gains fall inside that noise), and
  - **`baselineFlipRate` was measured** (fixes do not accumulate; for a measured noise
    baseline a gain cannot be told apart from a flip).

  Otherwise the mem-side attempt stays `backfilled:false` and is excluded from
  `getCardAttemptStats` — noise is never archived as gain.

- **Untargeted regressions recorded, not smuggled.** claw-mem's backfill partition
  requires `fixed ∪ missed ⊆ predictedIssueIds`; a regression is not a predicted issue,
  so it cannot ride in mem's `missedIds` (doing so would corrupt `fixedRate`). Regressions
  land in the local ledger's `missedIds` union with `regressedIds` provenance; the mem
  partition stays strict.

- **`RSILoop` wiring (`src/rsi_loop.ts`, default off).** `config.simAttempts` /
  `predictedIssueIds` / `attemptEvaluation`. Pre-registers attempts in the propose stage
  (before verify/adoption) and backfills at verify's end only when evaluation evidence is
  supplied. With `simAttempts` off, the path returns early — no ledger write, no mem
  write, no error.

- **Tests: 20 new**, including a **real-claw-mem contract lock** (`new MemoryManager(...)`,
  not a mock) asserting duplicate-`runId` rejection, partition rejection, and
  backfilled-only stats.

### Version

Eight version sites bumped in lockstep to `6.13.0` (root `package.json`,
`openclaw.plugin.json`, `claw_rsi_plugin/package.json`,
`claw_rsi_plugin/openclaw.plugin.json`, and both lock files at `version` +
`packages[""].version`). `tests/version-consistency.test.ts`: 4/4.

### Known limitations (stated, not hidden)

- **`simAttempts` is off by default.** In production it does nothing unless a host turns
  it on and supplies `predictedIssueIds`. Nothing in this release turns it on.
- **`baselineFlipRate` requires a control run.** Every adoption that wants an honest
  backfill costs roughly **2× evaluation** (≥2 rounds of the changed system plus a
  measurement of the unchanged system).
- **`regressedIds` stays local.** Cross-repository statistics remain incomplete until
  claw-mem adds a regression slot; that proposal is recorded for claw-mem v8, mem is
  untouched here.
- **`tests/actions-runner-probe.test.ts` is environment-dependent.** It asserts
  `'needs-rewrite'` where some environments report `'not-applicable'`. The same test
  **fails on the v6.12.0 baseline**, so this is pre-existing and unrelated to v6.13.0.
- **Test totals are environment-specific.** Acceptance environment: 100 files /
  939 passed / 1 skipped. A local re-run without the CI environment setup reports
  938 passed / 1 failed on the probe test above. Both are real; the difference is the
  environment, not the code.

### npm publish status

If the `Release` workflow's npm publish step fails with `E403 ... token does not match
expected scopes`, the `PACKAGES_TOKEN` secret needs a `write:packages` scope. In that
case this GitHub Release is published and **the npm package is not** — the GitHub
Release is the primary artifact for this repository.
