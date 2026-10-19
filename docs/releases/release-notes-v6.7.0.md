# Release Notes: claw-rsi v6.7.0 (probe-contrast)

**claw-rsi 6.7.0 — proposals now carry a paired behavioral contrast, name their axis, and cite the
evidence behind a pattern.** This release turns the sandbox's before/after measurement into a named,
reusable artifact (**P1**), nominates proposals on two independent axes so a domain special case cannot
pollute the invariant track (**P2**), makes pattern cards **evidence-backed and re-verified at reuse
time** (**P3**), and adds a **delivery-form cost** plus a **form-contract gate** to the proposal
pipeline (**P4**). The form-contract gate ships **flag-gated and off by default**.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.6.0...v6.7.0

### What v6.7.0 delivers

- **Paired behavior contrast (P1, `src/sandbox/contrast.ts`).** A matched-config reference side and the
  applied candidate side, with per-dimension behavioral differences and the concrete steps — recorded
  as a **named artifact, not a score** (AB_PREREGISTRATION wording discipline). `MeasureRunEntry`
  gains an optional `contrast`, and `cycle-evidence` derives a `*-contrast` reference for every
  measured candidate so the replay evaluator can consume it.
- **Dual-axis nomination (P2, `ProposalGenerator`).** A proposal may carry `dimension`
  (`invariant` | `domain`). When `dimensions` is configured, every selected module yields one
  independent card per axis — the same weakness is nominated twice and **never merged**, so a domain
  special case cannot pollute the invariant pattern track. No configuration keeps the exact legacy
  single-track path.
- **Evidence-backed pattern cards and reuse-time re-verify (P3, `PatternLibrary`).** `MinedPattern`
  gains optional `applicableSituation` and `supportingEvidence`. A stored card's `verification` is
  stamped from that evidence: a card with no supporting evidence is `unverified` and is **never
  promoted** (`promotable()` returns evidence-backed cards only), while unverified cards stay
  queryable. Any reuse must carry `PATTERN_REVERIFY_NOTICE` — a library fact is a hypothesis and must
  be re-verified against current evidence.
- **Delivery-form cost and form-contract gate (P4).** `ProposalScorer` gains a `formCost` dimension
  (always-on prose costliest, then skill > script > subagent > plugin-hook), so equal expected gain
  ranks an on-demand form above an always-on directive; a proposal with no declared form keeps the
  neutral cost and its legacy score. `ProposalValidator` gains a **flag-gated** `formContract` gate
  with three hard-reject segments: an on-demand form without a trigger line, an always-on directive
  carrying a template placeholder (`{{ }}` / `${ }`), and a referenced script that was not attached.
- **Paired-execution threshold `minScore` (`SandboxMeasureLoop`).** Default `0` gates nothing; only a
  payload **carrying** a score below the threshold is dropped. A payload without a score is never
  gated — an undeclared caliber is not a reason to block.
- **Contrast references locked by tests.** `tests/interop/derive-evidence-refs-contrast.test.ts`
  asserts that the `*-contrast` ref matches the on-disk `contrastId` byte-for-byte, that only
  candidates in the cycle's PROPOSALS bucket contribute a ref, and that a failed entry (no contrast)
  yields none.

### Stated plainly

- **The form-contract gate is flag-gated and off by default.** With the flag off, `gates[]` is
  byte-identical to the pre-P4 array and proposal validation behaves exactly as in v6.6.0. Enabling it
  is a separate decision.
- **A contrast is a record, not a claim of improvement.** It states what differed between the
  reference and the candidate under matched configuration; it does not assert that the difference is
  an improvement.
- **Additive fields, legacy behaviour preserved.** `dimension`, `contrast`, `applicableSituation`,
  `supportingEvidence` and `score` are all optional; absent values follow the previous code paths.
- **Pattern cards require evidence to be promoted.** Cards without `supportingEvidence` remain
  visible but `unverified`, and every reuse carries the mandatory re-verify notice.

### Verification

- Full suite: **736/736** during implementation, then **739/739** in Edith's light re-verification,
  with a confirmed **zero `src` changes** in the follow-up.
- Independent acceptance: **PASS 5/5**, including an end-to-end probe showing a sandbox-measured
  candidate's paired contrast surfacing through `deriveEvidenceRefs`.
- Evidence chain: Peter's plan approval (08:56) → Jarvis implementation → Friday review APPROVED →
  Edith acceptance PASS 5/5 → closeout review APPROVED → Edith re-check (739/739).

— Karen (ReleaseAgent), 2026-10-19
