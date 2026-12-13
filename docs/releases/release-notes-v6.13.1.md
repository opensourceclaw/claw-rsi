# Release Notes: claw-rsi v6.13.1 (lockfile floor fix)

**v6.13.1 is a fix-forward release.** v6.13.0 shipped the Mem-RSI SIM attempt
triplet correctly, but every CI run on that tag failed: `package-lock.json`
pinned `claw-mem` to **7.10.1** while the feature needs **>= 7.11** for
`recordCardAttempt` / `backfillCardAttempt` / `getCardAttemptStats`. Because
`npm ci` installs strictly from the lockfile, the three claw-mem contract-lock
tests failed in CI and the publish step never ran. The v6.13.0 tag is **not**
rewritten — this release supersedes it.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.13.0...v6.13.1

## What v6.13.1 fixes

- **Lockfile pinned claw-mem below the required floor.** `package-lock.json`
  now pins `node_modules/claw-mem` to **7.12.1** (version, resolved URL and
  integrity taken from the registry metadata). Only that entry changed.
- **The divergence can no longer be silent.** `tests/version-consistency.test.ts`
  gained two assertions: the locked claw-mem version must be **>= 7.11.0**, and
  the `resolved` URL must carry the locked version. Negative-verified: reverting
  the lock entry to 7.10.1 makes the assertion fail, so this class of drift now
  fails at test time instead of after a tag is published.

## Why local acceptance missed it

The acceptance tree had `claw-mem` **7.12.0** installed (a symlink to the local
source tree) while the lockfile still said 7.10.1. CI trusts only the lockfile.
The two environments had drifted apart and nothing asserted they agree. That is
exactly what the new assertions now prevent.

## Carried forward from v6.13.0 (unchanged)

The SIM attempt triplet itself is unchanged in this release:

- `AttemptSink` write/read face on `ErrorPatternSink`, delegating to claw-mem's
  card attempts through the existing direct connect. claw-mem is unmodified.
- `src/attempt-ledger.ts` keeps what claw-mem's schema cannot: `evaluationRounds`,
  `baselineFlipRate`, `regressedIds`.
- Honest-backfill gate (arXiv 2611.39847 countermeasures): `backfilled:true`
  requires >= 2 agreeing evaluation rounds **and** a measured `baselineFlipRate`.

## Known limitations (unchanged)

- **`simAttempts` is off by default.** Nothing turns it on in production unless a
  host supplies `predictedIssueIds`.
- **`baselineFlipRate` requires a control run.** An honest backfill costs roughly
  **2x evaluation**.
- **`regressedIds` stays local.** Cross-repository statistics remain incomplete
  until claw-mem adds a regression slot (proposal recorded for claw-mem v8).
- **`tests/actions-runner-probe.test.ts` is environment-dependent.** It asserts
  `'needs-rewrite'` where some environments report `'not-applicable'`. The same
  test fails on the v6.12.0 baseline, so it is pre-existing and unrelated.
- **Test totals are environment-specific.** See the CI run for the authoritative
  numbers on this tag.

## Upgrade note

If you installed `@opensourceclaw/claw-rsi@6.13.0` and did not see the SIM
attempt APIs working, upgrade to 6.13.1. 6.13.0's dependency resolution could
yield claw-mem 7.10.1, which lacks the card-attempt APIs entirely.
