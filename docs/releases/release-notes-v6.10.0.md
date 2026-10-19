# Release Notes: claw-rsi v6.10.0 (profiles + task bank + drift + three gates)

**claw-rsi 6.10.0 makes the harness profile a first-class, immutable artifact and gives the loop a
real task supply.** **S4-M3** adds a content-addressed `ProfileRegistry` with deterministic routers
and pass-through of the task envelope's regime and reveal stamp. **S3** adds a time-stamped task bank
(the first real `TaskSupplyFace`), read-only behavioral drift detection, a pre-scorer leakage screen,
a stability floor, and a calibrated cost gate. **The three gates are capability surfaces: they are
implemented, tested and exported, but `rsi_loop.ts` does not call them yet** — wiring is the R7
closeout.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.9.0...v6.10.0

### What v6.10.0 delivers

- **Content-addressed profile registry (S4-M3).** The only source of truth is
  `.devclaw/harness-profiles/<profileId>/<version>/<contentHash>/profile.json`. A
  `profileId@version` is registered at most once; different versions may coexist under one id.
  `list()` reads `summary.json` only — it never loads a profile body. There is deliberately **no
  dual write**: a git mirror, if added later, can only be an optional read-only mirror.
- **Deterministic routers (ruling 4).** `SingleProfileRouter` and `RegimeTagRouter` are
  non-agentic, deterministic and cost-bounded. A derived regime label is accepted only above a
  conservative confidence threshold (default **0.8**); below it the task is treated as having no
  regime and falls back to the default profile.
- **Task envelope pass-through and evidence annotation.** Regime and reveal stamps travel with the
  envelope, and cycle evidence gains an additive environment-annotation face.
- **Time-stamped task bank v1 (`JsonTaskBank`).** The first real `TaskSupplyFace`. A task carries
  `admittedAt`, an optional initial-measurement difficulty baseline, a regime label and a reveal
  stamp; missing sources stay absent (cold start) — **no difficulty score and no reveal stamp are
  invented**. The temporal-reveal gate returns only tasks whose reveal stamp exists and is
  `<= notBefore`; a task without a stamp cannot satisfy the gate.
- **Behavioral drift detection (read-only).** Outcomes are grouped by regime and two consecutive
  windows of equal size are compared; a signal fires when the success rate shifts at or above the
  threshold **or** the dominant success pattern changes. It is pure, deterministic and read-only — it
  never writes the ledger or changes a verdict.
- **Leakage screen before scoring.** Runs before `ProposalScorer`: a candidate that encodes
  task/session/run-specific content is flagged and withheld from scoring. Uncertain hits are
  **flagged, never silently dropped**.
- **Stability floor.** Repeated measurements estimate `δ_observed` (default 95th percentile,
  median aggregation) and yield the admission inequality `ΔS >= −δ_observed`. Fewer than two
  repeats is an explicit **cold start**; no δ is fabricated.
- **Calibrated cost gate (disabled by default).** `ΔCost <= β0 + β1 · max(ΔS, 0)`; evaluation is
  pure and β comes from a conservative envelope over measured pairs. The default admission path
  still uses `DISABLED_COST_GATE`.

### Stated plainly

- **The three gates are capability surfaces, not live behavior.** The leakage screen, the stability
  floor and the cost gate are implemented with APIs and tests, but **`rsi_loop.ts` does not call
  them yet** — wiring waits for the R7 closeout. This release must not be read as "the gates are
  executing online".
- **The cost gate defaults to DISABLED.** It passes everything; enabling a calibrated gate requires
  accumulating β calibration data and a **separate approval**.
- **Real-container conformance still has to run in CI.** It requires
  `RSI_CONTAINER_TEST_IMAGE` (digest-pinned). Locally the container suite is skipped when no runtime
  is present — explicitly, never silently green.
- **Drift detection is read-only.** It is a signal surface and does not change measurement verdicts.
  The task bank v1 is the **first real `TaskSupplyFace`** implementation.

### Verification

- Merge tree re-verified: **839 passed + 1 skipped** (the skip is the M2 real-container suite with no
  runtime), `tsc` **0 errors**.
- S3: 819/820 (1 skip) → Friday review APPROVED → Edith acceptance **PASS 6/6** (including the P1
  merge pre-check).
- S4-M3: **20/20 side-checked**, with merge-tree coverage.
- Evidence chain: roadmap approved (10-19 20:54) → implementation → Friday double APPROVED → Edith
  S3 PASS 6/6 → merge-tree verification 839 + 1 skip / tsc 0.

— Karen (ReleaseAgent), 2026-10-20
