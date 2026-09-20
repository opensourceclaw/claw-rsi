# Release Notes: claw-rsi v6.0.0 (GA)

**claw-rsi 6.0.0 — General Availability.** The v6 line is done: the strategy that governs this
engine's own improvement is now a governed, replayable, auditable object — and every cycle can
export its decision evidence into the family's process ledger. **Improvement you can replay,
and prove.**

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v5.8.1...v6.0.0

### What v6 delivers (beta.1 → rc.3, each shipped through the full release chain)

- **Governed meta-policy lifecycle** (rc.1): five decision points form a content-addressed
  policy version (`π:<hash>`); every change passes a four-piece acceptance gate (lineage /
  replay evidence / rollback point / non-degradation) with **zero auto-admission** — the gate
  verdict is verdict-only; adoption is a governed human action.
- **Evidence interop** (rc.2): every cycle can export its decision evidence as a claw-graph
  importable run-record — which proposals were made, what happened to them, which policy
  versions changed and on what replay evidence. Opt-in (`RSIConfig.evidenceExport`, default
  `false`); watermark-incremental; degrades to `skipped-no-graph` and never throws.
- **Integration & hardening** (rc.3): three-domain E2E suite (12 tests, E1–E5) including the
  full policy load-bearing chain; family dependencies caught up (claw-mem 7.8.0, claw-ctx
  6.10.0, claw-cog 6.6.1, openclaw 2026.9.2); performance anchors recorded; security audit
  zeroed in both scopes (from 11 prod / 16 total advisories — all entered through the single
  `openclaw` dependency).

### Charter boundary (explicit, non-negotiable)

claw-rsi operates **inside governed Level-2 autonomy**: goals and success criteria are fixed by
humans; the engine improves the *strategy* of exploration — never the improvement mechanism
itself (the L5 boundary). Strategy selection is decided only by an external, fixed evaluation
surface (replay scoring + human-auditable evidence); it never self-certifies.

### Replayability boundary (what "replayable" does and does not mean)

The replay evaluator covers **only offline-decidable surfaces** (scoring, gating, prioritization,
batch orchestration). Effects that require real execution to manifest are **not** claimed as
replayed; the evaluator reports confidence and sample size, and marks insufficient samples
"advisory only". No real-scale strategy-search performance is claimed — the sample-size honesty
rule (charter §2) applies throughout.

### Breaking changes vs 5.8.1 (disclosure)

- **Plugin face**: v6 ships the `claw_rsi_plugin` face only; the legacy `openclaw_plugin` face
  was migrated at beta.1 and the `./pi` export — structurally broken since introduction and
  consumer-free family-wide — was removed at rc.3. The package `exports` map is now exactly
  `{"." : "./dist/index.js"}`; no CLI/bin beyond the pre-existing `rsi`.
- **`neoclaw` is no longer a bundled file dependency** (5.5.4+): optional peer
  (`peerDependenciesMeta.optional`); consumers are no longer forced to pull it.
- **dist-tag `latest` moves 5.8.1 → 6.0.0 with this release.** The `rc` and `beta` channels
  remain for the v6 prerelease sequence. Dependents pinned to `^5.8.0` are unaffected until they
  choose to upgrade.

### Verification

- 50 test files / **508 passed / 0 failed** (×2 consecutively; independently re-run by
  acceptance and by a clean-tree release verification); typecheck 0; build 0.
- **Coverage (GA-week fresh run)**: statements 87.17 / branches 76.18 / functions 93.47 /
  lines 90.43 — branches clear the 75 threshold.
- Security: `npm audit` **0 vulnerabilities** in both scopes; 45-face malformed-choices matrix
  zero throws (two independent reproductions); `validatePolicyChoices` rejects 15/15
  malformations; the non-tolerant policy surface has zero consumers outside `src/policy`
  (final-guard grep on file; the D4 top-level-input ruling is maintained and registered for
  re-evaluation if a new consumer appears).
- Real-package smoke 10/10 against claw-graph 0.14.0 (`graphVerify: passed`, run-root slots
  land verbatim, `tokens: null` preserved — never 0).
- GA six-factor scoring: **48.5 / 60, all six factors ≥ 7** — see
  `docs/architecture/v6.0.0-ga-six-factor-reevaluation.md` for evidence and the honest-
  declaration section (including: no real-scale strategy-search data; performance anchors are
  records, not thresholds).

— Friday (ArchitectAgent), 2026-09-20
