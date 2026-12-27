<!--
Vendored snapshot of the claw-mem v7.8.0 injection-contract data face — the
frozen writeback semantics (§3) and additive extension (§6) that claw-rsi
v5.8.0 T1/T2 read faces consume (source-lock).

Source: claw-mem/docs/contracts/error-card-injection-contract.md
Captured: 2026-09-14 (from claw-mem working tree, v7.8.0 implementation)
Body (verbatim blocks, §3 + §6, document order):
  §3  hit / avoided writeback (host-driven, at run settlement)
  §6  v7.8.0 additive extension (dual-side card storage + policy composition framework)
Body sha256 (concat of the two verbatim blocks): cee685cca3ab04b764fe5b5866328177623fdfe9036a961e8ff9943a48d2f20a

Scope note: §3 is included because the fields T1/T2 aggregate (hitCount /
lastHitAt / avoided semantics) are defined there — §6 alone references the
writeback timing as "timing same as §3". §4/§5 are NOT vendored (not consumed by
rsi). The contract spells avoided-count semantics as "avoided = true"; the
literal identifier "avoidedCount" lives in mem's schema (types.ts), not here.

Variant note (protocol v4.3.2): dependency repo .gitignore face (docs/ not committed) — cloning the dependency repo
≠ file reachable. claw-mem's .gitignore ignores the whole docs/ tree, so claw-rsi's CI
step that clones claw-mem (ci.yml) still does NOT obtain this file.

Sync responsibility: re-vendor when (a) contract §3/§6 change in claw-mem, or
(b) claw-mem ships a v7.8.0 rework — re-verify the fields T1/T2 consume
(hitCount / lastHitAt / pathAttribution / cardType / lifecycle) stay aligned.
tests/diagnostics/governed-l2-metrics.test.ts asserts against this file only.
-->

## 3. hit / avoided writeback (host-driven, at run settlement)

| Step | Actor | Call / action |
|------|-------|---------------|
| run start | ctx/host | retrieve cards via §1; inject block via §2 |
| run end | host (or host-delegated ctx) | for **each card actually injected this run**: `mem.recordErrorPatternHit(cardId, { avoided, at })` |

**Verdict semantics (explicit — "recurrence" definition):**

- **hit** (always): the card was injected — `hitCount+1`, `lastHitAt` set.
  This is "the card was recalled", frequency evidence only.
- **avoided = true**: run completed normally **and** no error event in the run
  matched the card's `errorSignature.symptom` → the card worked (reuse value).
  Avoided hits auto-revive an inactive card (v7.6.0 mechanism).
- **avoided = false ("recurrence")**: an in-run error matched the card's symptom
  (literal/agreed symptom matching), or the run failed with a cause consistent
  with the card's `rootCauseCategory`/trigger. A run of HIT_WINDOW consecutive
  non-avoided hits demotes the card (mem-existing, never deleted).

**Verdict authority = the host.** mem and ctx never interpret error semantics
(same discipline as "the graph never judges run success"). The contract locks
fields and timing only. If the host never writes back, statistics simply stop
updating (v7.6.0 status quo) — there is no fabricated-data path.


## 6. v7.8.0 additive extension (dual-side card storage + strategy composition framework)

**Authority**: `claw-mem/docs/design/v7.8.0-strategy-cards-design.md` (APPROVED
2026-09-14). Everything is **additive**: the default path (v7.7.0 callers) behaves byte-for-byte unchanged.

### 6.1 cardType dimension (schema + queries)

- `ErrorPatternCard.cardType?: "error-pattern" | "success-strategy"` — default =
  `"error-pattern"` (zero migration for v7.6.0 cards; old-card metadata does not write a `card_type` key, bytes unchanged).
- Success-side payload `successStrategy: { subtype: "procedural" | "strategic" | "tool-usage";
  applicableWhen: string; steps: string[≥1] }` — required when cardType = `"success-strategy"`
  (write gate **V1'** validates both directions: reject a success card missing the payload / reject a non-success card carrying it).
  Semantic reuse: `errorSignature.trigger` = the applicableWhen mirror slot (passed explicitly by the caller),
  `resolution` = a one-sentence summary of the strategy.
- Queries: `findCardsForInjection({ cardType? })` — defaults to `"error-pattern"`
  (v7.7.0 behavior byte-for-byte unchanged); `queryErrorPatternCards({ cardType? })` — defaults to
  `undefined` = both sides returned in full (audit-surface semantics).
- V3a cross-type duplicate detection still warns without rejecting (an error card + a strategy card coexisting = a legal and valuable state).

### 6.2 Injection format (✅ lines + dual-side header)

```
[Experience Cards]                       ← block header when strategy cards are included; pure error cards still use [Error Pattern Cards] (byte-for-byte unchanged)
- ⚠️ [<cardId> | root: <category> | from: <source>] <trigger> → <resolution first sentence>
- ✅ [<cardId> | strategy: <subtype> | from: <source>] <applicableWhen> → <steps[0]>…
```

- The sub-type segment of ✅ lines is structurally parallel to ⚠️ lines (cardId anchor + from provenance retained, for write-back references);
  the `…` after `steps[0]` appears only when more steps remain (a single step carries no ellipsis).
- The block header adapts between its two states based on content; for a pure error-card list, the block header and lines are **byte-for-byte unchanged** (v7.7.0 compatibility lock).
  Truncation (whole-card drop / `(+N more suppressed)`) is shared by both sides.

### 6.3 Write-back extension (lifecycle, §3 extended fields)

`CardEffectiveness.lifecycle?: { stableRuns?: number; backwardRetention?: number;
pathAttribution?: string }` — written back by the host (timing same as §3); this version **only creates the fields + persists them +
surfaces them in reports, without fabricating data** (continuation of the v7.6.0 T3 honesty boundary).

### 6.4 T2 placeholder

`findCardsForInjection({ statusKey? })` — accepted but not weighted (ordering unchanged; weighting will be enabled once ctx
consumes measured data, design §3).

