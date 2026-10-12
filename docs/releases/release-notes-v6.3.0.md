# Release Notes: claw-rsi v6.3.0 (E3)

**claw-rsi 6.3.0 — the selection side gets its gates, and the honesty is built into their shape.**
The engine can now refuse a candidate on the way *in* as well as measure it on the way out: three
selection-side gates (a noise floor, a within-band shaping score, an over-band cost bound) act as a
**non-compensatory conjunction** — each vetoes independently, and a high score cannot buy a cost
exemption — plus a **DomainGuard** that merges the ModularRSI verification trio into one gate of
three transparent segments. The capability is **off by default**: with `selectionGates` and
`domainGuard` unset, the emitted report is byte-identical to 6.2.0. **Gates that ship inert, and
say so.**

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.2.0...v6.3.0

### What v6.3.0 delivers

- **Selection-side trio, non-compensatory.** The accept form is
  `floor(S′ ≥ S★−δ) ∧ c ∧ DomainGuard`; each gate returns its own verdict and rejects
  independently — the score can never buy a cost exemption. Gate order is
  `[leakage?] → [domainGuard?] → [noiseFloor, shaping, cost?] → safety → plausibility → governance`.
  The three sub-gates:
  - **`noiseFloor`** — raw score below `S★ − δ` is rejected (the bound is inclusive on the pass
    side); with no `S′` source it is **skip-degraded**, and an uncalibrated `δ` marks the verdict
    `degraded` with `selection:noise-floor-uncalibrated`.
  - **`shaping`** — within-band score `w_s·ΔS − w_c·ΔC + w_n·ν > 0`, where `ν` is *structural*
    novelty (`component ∈ Kstr`); **`cog` → `context-management` edits have `ν = 0`** (so the
    engine cannot collapse onto tuning context parameters).
  - **`cost`** — over-band candidates must satisfy `ΔC ≤ β0 + β1·ΔS` on the rsi-native measure
    (`AcceptanceCost.cycles + attempts`); β-involved passes are marked **`provisional`**.
- **DomainGuard — one gate, three segments.** The ModularRSI verification trio is merged into a
  single gate with **segment-level transparency**: `programCheck`, `generalizationReview`,
  `executionVerification`, each reported as `pass` / `skipped-degraded` / `fail` in `segments`.
  It is **fail-open** (rejects only on an explicit structural failure) and **read-only** (it never
  rewrites the candidate it judges).
- **Additive gate surface.** `GateName` gains `domainGuard` / `noiseFloor` / `shaping` / `cost`;
  `GateResult` gains `segments?` / `degraded?` / `provisional?` (carried only by E3 gates; the
  E1/E2 gates never set them). Consumers read known gate names and ignore unknown ones.
- **Rejection plane widened.** The top-level `rejections` key is now carried by **any
  rejection-producing flag** (`leakageCritic`, `selectionGates`, `domainGuard`) — all off means the
  key is absent, i.e. byte-identical to E2.

### Stated plainly

- **Default off, byte-locked.** With both new flags unset, no gate is added to `gates[]` and no
  branch enters the new code; the emitted report is byte-identical to 6.2.0 E2 OFF. Relative to
  `b6d555f`: the E1 fixtures and `package.json`/lock show 0 diff.
- **The gates ship inert, and that is the point.** Candidate-level `ΔS` (`S′`) has **no source
  today** (`ProposalScorer` is not wired, ruling R7), so `noiseFloor` degrades to skip rather than
  guessing. A `candidateGateInputs` wiring seam lets the gates **wake when sources feed inputs** —
  with **zero gate-code change**.
- **`δ`, `β0`, `β1` are DESIGN constants, not measured values.** They are declared in the constant
  face as such (the `REPLAY_BETA_*` precedent); an uncalibrated `δ` yields a `degraded` verdict, and
  β-involved passes stay `provisional` and are never auto-admitted. Calibrating `δ` against a
  repeated-evaluation baseline harness is a recorded protocol **pending a live harness**.
- **Boundary semantics, on the record.** `noiseFloor` rejects on `sPrime < S★ − δ`, so *equality
  passes*. This matches the design expression; a downstream preference for "reject at the floor"
  would be a separate ruling.
- **No duplicate gates.** Regression detection reuses the existing `auto_rollback` (pre-hoc gates vs
  post-hoc regression, complementary); generalization judging only *declares* the
  `CrossProjectValidator` wiring seat (the pattern-level → diff-level upgrade is not pre-implemented).

### Verification

- Full suite: **599 passed / 58 files / 0 failed** (= 6.2.0 baseline 565 + 34 new); `tsc --noEmit`
  rc=0; `npm run build` rc=0; **zero new dependencies**.
- Independent acceptance: **7/7 PASS** (`inbox/inbox-results/task-edith-v630e3-acceptance-20261012.md`),
  including 14 self-built probes (14/14) and git evidence of a byte-lock against `b6d555f`.
- Evidence chain: design APPROVED (`30d535b`, Friday design-review, 8 rulings) → code-review APPROVED
  (`friday-codereview-v630e3-implement-20261012`, 6 semantic rulings confirmed) → acceptance 7/7 →
  release commit `c544313`.

— Karen (ReleaseAgent), 2026-10-12
