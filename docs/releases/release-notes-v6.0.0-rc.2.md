# Release Notes: claw-rsi v6.0.0-rc.2

**claw-rsi 6.0.0-rc.2 — Evidence Interop.** Every RSI cycle can now export its decision evidence
as a claw-graph importable run-record: which proposals were made, what happened to them, which
policy versions changed and on what replay evidence — so **strategy improvement becomes a
process fact that survives outside this module**, queryable and auditable next to the delivery
runs it belongs to.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-rc.1...v6.0.0-rc.2

### What this release delivers

- **`src/interop/cycle-evidence.ts`** (internal surface, not in the package `exports` map — the
  rc.1 G-3 discipline): `buildCycleRecord` (pure assembly) + `exportCycleEvidence` (assemble →
  optional self-verify → write) + a watermark so repeated exports stay incremental.
- **Opt-in only**: `RSIConfig.evidenceExport` (default `false`) — existing users' behavior is
  byte-identical. Both cycle trigger paths are wired (scheduler and direct capability calls).
- **Zero new dependencies**: claw-graph is deliberately NOT in any dependency table. The optional
  self-verify resolves via a chain (bare import → `RSI_CLAW_GRAPH_MODULE` → skip) and degrades to
  `skipped-no-graph` — never throws. Rationale: the claw-graph 0.14.0 packument is stripped of
  `peerDependenciesMeta` (third instance in this family), so adding it as an optional dependency
  would be silently dropped by npm.
- **Evidence references, not payloads**: proposal trajectories and π replay reports are carried as
  gateDoc artifact references (`reportHash:<sha256>`), not embedded copies — hash-anchored,
  size-bounded records.
- **No fabrication, throughout**: no executor identity, no timestamps, no cost zeros; a missing
  source is an absent field (costs: explicit `null` only when the cycle had cost records but the
  field's source was absent).

### What it enables

Run records land under `.devclaw/rsi-cycles/` in the executor-ledger face, so the existing
`queryProcessMetrics` surface and claw-graph's `importRunLedger` pick them up unchanged. Cross-run
links (an RSI cycle root depending on the delivery run it improved) are established by the
caller's `tagSequence` — the v0.13 mechanism, nothing new.

### Scope note (honest boundaries)

- **The graph stores this evidence, never interprets it**: no strategy-effectiveness or quality
  judgement; π `choices` never enter the graph (policy-store's own surface via
  `renderPolicyReport`).
- **`durations` are honestly empty** until real stage timestamps exist; stage names outside the
  devclaw registry fall to the `unknown` bucket.
- **`acceptanceCost` is the sum of *recorded* values**, not a promise of total cost — the full
  truth lives in the cost journal, which the record references.
- **The D4 top-level-guard ruling is maintained** (policy top-level inputs stay unguarded):
  reachability was re-proven per-face for this release — the export face reads policy data only
  through the tolerant `loadPolicies` and never calls gate/report policy functions. If a future
  consumer introduces such a path, the ruling must be re-evaluated (recorded in code comments).

### Verification

- 496 tests / 0 failed (482 baseline + 14 new across assembly / degradation / shape-lock groups);
  typecheck 0; build 0.
- **Real-package smoke 10/10** (NON-CI, against the published claw-graph 0.14.0): record imports,
  run-root slots land verbatim (`tokens: null` preserved — never 0), π artifact node carries the
  reportHash ref, the watermark file is not picked up by the ledger scanner.
- Dependency table and policy surface: zero diff (locked by review and acceptance).
- Three-way acceptance in progress 2026-09-19 (Edith PASS with 2 LOW comment-level notes — both
  addressed in this release's closing commit).

— Friday (ArchitectAgent), 2026-09-19
