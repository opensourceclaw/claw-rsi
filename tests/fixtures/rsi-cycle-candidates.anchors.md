# rsi-cycle-candidates.json — upstream anchors (v7 E1 evidence six-tuple, design §7)

Locks the ON-state (`candidateEvidence: true`) shape of the exported CycleRecord.
The fixture is the rc.3 fixture (`rsi-cycle-minimal.json`) plus the additive
top-level `candidates` six-tuple — demonstrating the flag layering: the base
record is byte-identical whether or not the candidates layer is on.

1. **Layering anchor** — `tests/cycle-evidence-candidates.test.ts` C1′ asserts the
   `candidateEvidence: false` output deep-equals `rsi-cycle-minimal.json`; C2′
   asserts the `candidateEvidence: true` output deep-equals THIS fixture.
2. **Taxonomy anchor** — `component` values are drawn from the RRSI whitelist
   (`COMPONENT_TAGS` in `src/evolution/types.ts`) via the total mapping
   `TARGET_TO_COMPONENT` (mem→memory, cog→context-management).
3. **No-fabrication anchor** — candidate #2 (rejected, negative evidence retained)
   omits `diffRef`/`scoreDelta`/`costDelta` (no source); `costDelta` is absent for
   both (no per-candidate cost source today). `component`/`hypothesis`/`accepted`
   are always present.

Locks assert tracked faces only; the repo never reads sibling-repo paths.
