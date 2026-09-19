# Release Notes: claw-rsi v6.0.0-rc.3

**claw-rsi 6.0.0-rc.3 — Integration & Hardening.** No new scope: this release closes defects,
catches the package up to its dependency family, and adds the first end-to-end integration suite
— so the v6 line is ready to harden toward GA.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-rc.2...v6.0.0-rc.3

### What this release delivers

- **Security audit zeroed, both scopes**: `npm audit --omit=dev` and the full-tree audit both
  report **0 vulnerabilities** (from 11 prod / 16 total). Achieved by the single-point
  `openclaw` upgrade **2026.7.1 → 2026.9.2** (all 11 runtime advisories entered through that one
  dependency; `fixAvailable` was True on every item). The dev chain moved to **vitest 5.0.1**
  after the minimal-step fix failed — first run came back 496/496 with zero migration.
- **Family catch-up**: claw-mem `^7.8.0`, claw-ctx `^6.10.0`, claw-cog `^6.6.1`. The claw-rl
  nested `claw-graph@^0.13.0` pin is registered as that repository's own task — deliberately not
  touched here.
- **`./pi` export removed** (two-rc defect closed): the entry pointed at `pi_plugin/index.ts`,
  a path neither shipped in `files` nor buildable as shipped — structurally broken
  (`ERR_MODULE_NOT_FOUND`) since it was introduced, with zero consumers family-wide
  (grep-verified). The `pi_plugin/` source itself stays in the repository. The exports-surface
  guard test was updated **as part of the fix** — it previously locked the broken shape.
- **E2E integration suite** (`tests/e2e/`, 12 tests, E1–E5): mem→finding/proposal and scheduler
  full chains, ctx/cog signal paths, and **E4 — the policy load-bearing chain** (π⁰ → gate
  `requires-human-review` with zero auto-admission → manual adoption → `[not-wired]` report →
  POLICY bucket export): the rc.1 and rc.2 surfaces linked end-to-end for the first time.
- **Performance anchors P1–P3** recorded in `docs/performance-baseline.md` (v6 anchors section):
  `policyFourPieceEval` mean 0.229 ms, `exportCycleEvidence` mean 3.026 ms, real-package
  `importRunLedger` smoke 3.696 ms — no thresholds asserted (design decision), numbers recorded
  for comparison across the rc line.
- **README rewritten in English** for the v6 line (ADR-010): version and status current, v6
  surfaces documented.

### Scope notes (honest boundaries)

- **Legacy performance anchors — comparison gap recorded plainly**: the 2026-08-20 anchors ran
  on a harness face (`openclaw_plugin/` + `dist_ts` layout) retired by the v6 plugin migration;
  no rebuild path exists on this tree. Re- establishing comparable anchors is listed as a
  **GA-front candidate for the Product Owner to decide** — it does not block this release.
- **claw-ctx local-install caveat (acceptance finding, non-blocking)**: the dependency is pinned
  correctly at the declaration level (`spec ^6.10.0` + lockfile 6.10.0); the *installed*
  verification of `claw-ctx` on a local machine requires a GitHub Packages token with
  `read:packages` for that package's packument. CI (which holds a valid `PACKAGES_TOKEN`)
  resolves and installs it — the local `npm ls` silence is an environment face, not a code
  defect; the tolerant-require bridge keeps functionality unaffected either way.
- **Top-level policy inputs remain unguarded** (D4 ruling maintained, rc.2): no new consumer of
  the non-tolerant policy functions exists on this tree (grep re-run as D6 pass #1). GA gets the
  final pass.
- The E1b isolation incident (EffectTracker default path polluting the repo root) is closed by
  scoping the test to a workspace path; `testTimeout: 30000` addresses pre-existing flaky
  timeouts under load — no assertion semantics changed.

### Verification

- 50 test files / **508 passed / 0 failed**, twice consecutively (acceptance used
  `--maxWorkers=2` under external load; both failures of the first pass were isolated to
  machine load and re-run clean); typecheck 0; build 0.
- Real-package smoke 10/10 against the published claw-graph 0.14.0, re-run independently at
  acceptance.
- CI green on the release commit (`d4bfd93`): 3/3 jobs success.
- Acceptance: PASS (A1/A2/A3/A5/A6 + red lines); A4's claw-ctx item is the environment-face
  caveat above, with the wording fix adopted into these notes.

— Friday (ArchitectAgent), 2026-09-20
