# rsi-cycle-minimal.json — upstream anchors (rc.2 Evidence Interop, design §7)

Per the D5 ruling in `docs/design/v6.0.0-rc2-evidence-interop-design.md` §5, the
fixture is locked against three anchors (the originally-cited
`executorLedgerWithSlots` does not exist in claw-graph v0.14.0 — the cited
design-plan name was never implemented as an embedded fixture):

1. **Contract anchor** — claw-graph ADR-003 + v0.14 design §2.3:
   `TaskAcceptanceCost = {tokens?: number | null, wallClockMs?: number | null}`
   (non-negative or explicit null), nested `additionalProperties: false`.
   The fixture's `acceptanceCost` follows that shape (`tokens: null` = the cycle
   had cost records but no token source — "no real source", never 0).
2. **Behavior anchor** — the published claw-graph 0.14.0 package:
   `scripts/evidence-interop-smoke.mjs` (NON-CI) imports this fixture via the
   real `importRunLedger` and asserts the run-root attrs land verbatim
   (including the `tokens: null` retention).
3. **Repo anchor** — `tests/cycle-evidence.test.ts` C1 asserts
   `buildCycleRecord` output deep-equals this fixture byte-for-byte (given the
   same injected inputs).

Locks assert tracked faces only; the repo never reads sibling-repo paths.
