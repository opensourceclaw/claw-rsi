<!--
Vendored snapshot of the claw-mem v7.8.0 strategy-cards design — the frozen
§2.1/§2.3 card signature and §5 lifecycle field names that claw-rsi v5.7.0
T2/T3 consume (source-lock).

Source: claw-mem/docs/design/v7.8.0-strategy-cards-design.md
Captured: 2026-09-14 (from claw-mem working tree)
Body sha256: aaef7e585565a08632009bb1d91a1a2087d7f5fd53872f445ea4764992412589

Variant note (protocol v4.3.2): dependency repo .gitignore surface (docs/ not committed) — cloning the dependency repo
≠ file reachable. claw-mem's .gitignore ignores the whole docs/ tree, so claw-rsi's CI
step that clones claw-mem (ci.yml) still does NOT obtain this file.

Sync responsibility: re-vendor when (a) the design doc changes in claw-mem, or
(b) claw-mem v7.8.0 ships — re-verify the frozen signature (cardType /
successStrategy.subtype / the three lifecycle field names) stays aligned. tests/diagnostics/
strategy-discipline.test.ts asserts against this file only.
-->

# claw-mem v7.8.0 Detailed Design — Dual-Side Card Storage + Strategy Composition Framework

**Author**: Jarvis (CodeAgent, B)
**Date**: 2026-09-13
**Project charter**: `docs/roadmaps/joint-v7.8.0-x-rsi-v5.7.0-strategy-cards-plan.md` (APPROVED by Peter 2026-09-13)
**Version carrier**: 7.7.0 (implementation complete, pending acceptance) → **7.8.0** (minor)
**Pairing**: the storage surface for claw-rsi v5.7.0 T2's card-production side — **this design's interface signature = the rsi-side consumption contract** (signature stability first)
**Evidence**: CLC factor-experiment methodology (methodology only); ReasoningBank memory-item schema (storage surface); Recuris WM residual half

---

## 0. Goals and Non-Goals

**Goals**: ① storage/query/injection support for `success_strategy_card` (success strategy card, three subtypes), paired with the rsi card-production side; ② state-signal placeholder in the retrieval key (ctx linkage); ③ making memory strategies explicit as composable slots + a factor-experiment evaluation protocol; ④ additive six-dimension card lifecycle fields.

**Non-goals**: no weight-side mechanisms whatsoever (model-agnostic); no automatic parameter tuning (evaluation data → proposal + approval); no changes to rsi/ctx/graph code; no touching the existing error_pattern_card contract (the hard compatibility surface of v7.6–v7.7).

---

## 1. Current-State Measurements (2026-09-13, read item by item)

| Fact | Location | Relation to design |
|------|------|---------|
| v7.7.0 injection API: `findCardsForInjection({triggerQuery?, triggerThreshold?, category?, limit?})` / `formatCardsAsReminder(cards, {maxChars?})` (contract §1/§2, Status: Active) | memory_manager.ts (v7.7.0 appended section) | The base surface T1 extends — **adding the cardType dimension must stay backward compatible (default = current behavior)** |
| Card schema (v7.6.0): `ErrorPatternCard{cardId, errorSignature, rootCauseCategory, resolution, verification?, effectiveness, provenance, createdAt}`; version chain via `_strategyRegistry.resolve("error_pattern_card").store(record)` (`_commitCard`, result.version increments) | types.ts:62-72; memory_manager.ts:1013-1034 | T1 additive extension point: same strategy + a `cardType` field (§2.1) |
| ADR-006 write gate (V1/V2/V3a/V3b/V3c) + rejection trace | memory_manager.ts:652-738 | Success cards reuse the same gate (mandatory provenance automatically covered — required by the project charter) |
| Statistics write-back `recordErrorPatternHit` (HIT_WINDOW demotion / avoided revival) | memory_manager.ts:833-871 | Lifecycle mechanism shared by both card sides |
| **Measured strategy scatter (the object T3 makes explicit)**: retention-engine (usage-based scoring, ρ=0.85 miss-decay, streak-cap 5, WMT source values); deprecated/decay (old decay being retired); GRACE_PERIOD_DAYS=30 (never-hit demotion grace period); HIT_WINDOW=5 (card demotion); dedup/merge (inlined in the write-gate path) | retention/retention-engine.ts, storage/error-pattern-card/constants.ts, memory_manager write path | The "implicit patchwork" is real — parameters are centralized but there is no composition view across strategies (§4) |
| ctx v6.10.0 already implements `TaskStatusSignal{taskType?, stage?, recentErrorIds?}` + `statusSignalKey` (exported) | ../claw-ctx/src/engine.ts (v6.10.0 section) | Real-shape basis for the T2 placeholder (not guesswork) |
| Contract document `docs/contracts/error-card-injection-contract.md` (Active) | docs/contracts/ | After the v7.8.0 extension, a new contract section must be synced (§2.4) |

---

## 2. T1 success_strategy_card storage support (P0, interface finalized = rsi consumption contract)

### 2.1 Schema (additive, same strategy family + cardType discriminator)

```ts
/** v7.8.0 additive——ErrorPatternCard gains a discriminator field and a success-side payload (legacy cards default to "error-pattern", zero migration). */
export interface ErrorPatternCard {
  // ── v7.6.0 existing fields (unchanged) ──
  cardId: string;
  errorSignature: ErrorSignature;      // success-side semantics below
  rootCauseCategory: RootCauseCategory;
  resolution: string;
  verification?: string;
  effectiveness: CardEffectiveness;
  provenance: { source: string; author?: string };
  createdAt: string;
  updatedAt?: string;
  // ── v7.8.0 additions (all optional) ──
  /** Card discriminator: defaults to "error-pattern" (zero migration for v7.6.0 cards); rsi explicitly passes "success-strategy" when producing success cards. */
  cardType?: "error-pattern" | "success-strategy";
  /** Required when cardType = "success-strategy" (write validation V1'); three subtypes. */
  successStrategy?: {
    subtype: "procedural" | "strategic" | "tool-usage"; // procedural / strategic / tool usage
    /** Trigger scenario (when to reuse this strategy)——reuses the ErrorSignature.trigger slot (errorSignature semantics switch by cardType). */
    applicableWhen: string;
    /** Strategy steps (procedural) or decision points (strategic/tool); ≥1 entry. */
    steps: string[];
  };
}
```

- **Semantic reuse**: on the success side, `errorSignature.trigger` = a mirror slot for applicableWhen (isomorphic storage; readers interpret it by cardType); `resolution` = a one-sentence summary of the strategy. Avoids new top-level structures; zero changes to version chains/indexes/serialization.
- **Write gate V1' (additive validation)**: `cardType === "success-strategy"` ⇒ `successStrategy` is required, `steps` must be non-empty, and `subtype` ∈ the three-subtype enum; `cardType` omitted/"error-pattern" ⇒ `successStrategy` must be absent (prevents dirty dual states). V3a similarity dedup applies to both sides within the same family (cross-type dedup still only warns——having both an error card and a strategy card for the same trigger scenario is a legitimate and valuable coexistence, not rejected).
- Version chain continues as-is: `_commitCard` unchanged (strategy "error_pattern_card" stored in the same family, version auto-increments).

### 2.2 Query/injection surface extension (backward compatibility as a hard constraint)

```ts
findCardsForInjection(query: {
  triggerQuery?: string;
  triggerThreshold?: number;
  category?: RootCauseCategory;
  cardType?: "error-pattern" | "success-strategy";  // v7.8.0 addition; defaults to "error-pattern" (v7.7.0 behavior byte-for-byte unchanged)
  limit?: number;
}): ErrorPatternCard[];

queryErrorPatternCards(filter: {
  category?: string; includeInactive?: boolean; limit?: number;
  cardType?: "error-pattern" | "success-strategy";  // v7.8.0 addition; defaults to undefined = both sides returned (audit-surface semantics)
}): ErrorPatternCard[];
```

- **Injection format differentiation (contract §2 extension)**: `formatCardsAsReminder` uses per-line icons by cardType——error cards `⚠️` (unchanged), strategy cards `✅ [strategy:<subtype>] applicableWhen → steps[0]…`; the block header adapts to content: pure error cards `[Error Pattern Cards]` (byte-for-byte unchanged), when strategy cards are included `[Experience Cards]` (unified header for both sides; pure strategy cards also use this header). **The default path (zero changes for v7.7.0 callers) produces byte-for-byte identical output**.
- Stats write-back `recordErrorPatternHit` works for both sides (hit/avoided semantics for strategy cards = recalled / adopted and no recurrence of the same class of problem——the judgment belongs to the host, same as the contract).

### 2.3 rsi consumption contract (signature stability commitment)

rsi v5.7.0 T2 card-production call surface = `storeErrorPatternCard({cardType: "success-strategy", successStrategy: {...}, errorSignature: {trigger: applicableWhen, symptom: <result summary>}, rootCauseCategory, resolution, provenance})`. **This design freezes that shape**; the rsi design document can simply reference this section.

### 2.4 Contract Document Sync

Add a v7.8.0 section to `docs/contracts/error-card-injection-contract.md` (cardType dimension, ✅ line format, dual-side header rules); Status stays Active (the extension does not break existing sections).

## 3. T2 Status-Driven Retrieval Key (P1, interface placeholder)

- ctx v6.10.0 is **already implemented** (not unfinalized; measurement corrects the project proposal): `TaskStatusSignal` and `statusSignalKey` are exported and stable.
- mem-side placeholder signature (this version only defines it, no wiring/consumption): add optional `statusKey?: string` to `findCardsForInjection` (callers pass what ctx's `statusSignalKey` produces) — in this version it is implemented as a **reserved retrieval-weighting parameter (accepted but not yet changing ordering)**; ranking weighting will be enabled after ctx consumption is measured (proposal item "leave an interface placeholder for the unfinalized part of the ctx implementation" → updated by measurement: the shape is finalized, the weighting logic still awaits data).

## 4. T3 Memory Policy Composition Framework (P1, CLC methodology)

### 4.1 Making policy slots explicit (what to retain × where to store × when to retire)

| Slot | Current policies (measured scattered points) | Explicit landing point |
|------|---------------------|-----------|
| RETAIN (what to retain) | importance scoring (importance.ts), usage-based scoring | `MemoryPolicySlot { id, dimension: "retain"|"store"|"retire", params, enabled }` |
| STORE (where to store) | storage strategies (episodic/semantic/procedural routing) | Same as above (strategy name + routing params) |
| RETIRE (when to retire) | retention ρ=0.85/streak 5, GRACE_PERIOD_DAYS=30, HIT_WINDOW=5, deprecated/decay | Same as above (params are the current values — making them explicit does not change behavior) |

- Delivery form: `src/policy/composition.ts` — `PolicyComposition { slots: MemoryPolicySlot[] }` + `describeActivePolicies()` (**reads out** the currently effective composition from the existing scattered points, a read-only projection); `apply(composition)` in this version supports only "replay as-is" (no behavior change); configurable = slot params can be overridden by a config file (takes effect on restart, no hot switching).
- **Not in this version**: automatic switching/tuning between compositions (explicitly stated in the proposal).

### 4.2 Factorial experiment evaluation protocol (measurable; mechanism cites CLC, methodology only)

- Measurement surface: each policy composition → observed metric set (retrieval hit rate / card demotion rate / storage growth / revival rate — all from existing statistics, zero new collection).
- Protocol: single-factor rotation (change only one slot param at a time) × fixed observation window → record main effects; **interaction effects** recorded as "composition pair" differences (complementary = superadditive / offsetting = subadditive; CLC empirically shows both states exist). Output = structured experiment records (JSON, written to `memory/policy-experiments/`, append-only) — **feeding back into the mem-domain protocol of the v11.2 baseline report**.
- This version delivers = protocol + record format + one dry-run sample (no conclusions produced).

## 5. T4 Card Six-Dimension Lifecycle Fields (P2, additive, no fabricated data)

Add optional statistics fields to `CardEffectiveness` (coexisting with the hitCount/avoidedCount family, system-written, not settable by callers — following the ADR-005 stance):

```ts
lifecycle?: {
  stableRuns?: number;        // Longitudinal stability: consecutive runs after injection without re-triggering the same class of problem
  backwardRetention?: number; // Backward retention: evidence count of being recalled across versions
  pathAttribution?: string;   // Path attribution: identifier of the most recent run in which this card was adopted (supplied and passed through by the host)
};
```

- Data source = host write-back (contract §3 extension fields); this version **only creates the fields + persistence + report exposure, no fabricated data** (continuing the v7.6.0 T3 honesty boundary); aligned with the same source as the rsi v5.7.0 T3 six-dimension acceptance gate and the v11 evidence-package event-family fields (cross-repo consistency tests go into the stub source lock).

## 6. Frozen Surfaces

| Surface | Commitment |
|----|------|
| Existing error_pattern_card contract | v7.6/v7.7 behavior unchanged verbatim (default cardType path fully compatible; formatCardsAsReminder default output bytes unchanged) |
| ADR-006 write gate | Rule set only adds V1' (additive); existing V1/V2/V3a/V3b/V3c decisions unchanged |
| rsi/ctx/graph | Zero code changes |
| Policy behavior | T3 explicitization is a read-only projection, changing no current behavior (ρ/streak/grace/HIT_WINDOW values as-is) |

## 7. Test Plan (≥20)

| Group | Coverage | Count |
|----|------|----|
| schema additive | Success card creation/editing/version-chain continuation; V1' bidirectional validation (success-strategy missing payload rejected / error-pattern with payload rejected); old cards read back with zero migration (4) | 4 |
| Type filtering | findCardsForInjection cardType filtering (default error-pattern verbatim compatible); queryErrorPatternCards dual-side audit surface (3) | 3 |
| Injection format | ⚠️/✅ line formats verbatim; dual-side block header `[Experience Cards]`; pure error-card output bytes unchanged (v7.7 compatibility lock) (3) | 3 |
| Statistics/lifecycle | Dual-side card recordErrorPatternHit; lifecycle field persistence and report exposure; no fabricated data when the host does not write back (3) | 3 |
| T2 placeholder | statusKey accepted without affecting ordering (default behavior lock); statusSignalKey shape consistent with the ctx export (stub source lock) (2) | 2 |
| T3 slots | describeActivePolicies reads out current values (ρ=0.85/streak 5/grace 30/HIT 5 value by value); apply replays as-is with zero behavior difference; experiment records written to disk append-only (4) | 4 |
| Compatibility | Full regression of v7.6 card fixtures; v7.7.0 injection API signature compatibility (old parameter-object calls behave verbatim) (2) | 2 |

Total 21 ≥ 20 ✓.

## 8. Decisions / Open Questions

| # | Item | Recommendation |
|---|----|------|
| 1 | Success side reuses the errorSignature.trigger slot (applicableWhen mirrored) vs a new top-level field | Reuse — zero changes to storage/indexing/dedup; readers interpret by cardType |
| 2 | V3a cross-type dedup still warns (does not reject) | Adopt — an error card and a strategy card coexisting is a legitimate and valuable state |
| 3 | Dual-state injection block header (error-only `[Error Pattern Cards]` / with strategies `[Experience Cards]`) | Adopt — zero breakage for v7.7 callers takes priority over naming consistency |
| 4 | T2 statusKey in this version: "accept but don't weight" | Adopt — ranking weights await real-world ctx consumption data |

---

— Jarvis (CodeAgent)
