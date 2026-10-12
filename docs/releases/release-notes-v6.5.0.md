# Release Notes: claw-rsi v6.5.0 (baseline harness)

**claw-rsi 6.5.0 — the noise-floor gate gets a way to be told what noise is.** Until now the noise
band `δ` was a declared constant. This release adds a **repeatable-evaluation baseline harness**: a
pure, deterministic bootstrap calibrator derives `δ` from replayed evaluations, an **append-only
ledger** records where it came from, and the selection-side noise floor can be **woken** with it on
the acceptance side. The honesty is **three-tiered** — `DESIGN` (a constant), `resample-model` (a
synthetic-model estimate), `observed` (a measured value) — and **only an observed `δ` clears the
gate's `degraded` mark**. Nothing changes by default: the gate's new parameters default to the E3
values. **A measured band, labelled with exactly how measured it isn't.**

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.4.0...v6.5.0

### What v6.5.0 delivers

- **Deterministic bootstrap calibrator** (`src/replay/calibrator.ts`). **Block bootstrap is
  primary** (default block length 5) with a **plain bootstrap control**; `δ = max(std,
  (p95−p5)/2)` taken **across sampling methods and across candidates** (the conservative max —
  wider over narrower). An inlined `mulberry32` PRNG makes it reproducible: **same input, same
  seed ⇒ byte-identical `δ`**. Constants (`N=1000`, `blockLength=5`, `seed=0x9e3779b9`,
  `minSamples=30`) are declared as **conservative defaults pending data backfill**.
- **Calibration ledger** (`.devclaw/rsi-calibration.json`, **append-only**). Each record is
  self-contained (`calibrationSource`, `n`, `blockLength`, `window`, `blockSpread`, `plainSpread`,
  `deltaCalib`, `seedSet`, `costCaliber`, `generatedAt`); `resolveCalibrationDelta(costCaliber)`
  reads it back to wake the gate. The **two cost calibers** (`rsi-native` / `host-tokens`) are
  calibrated **separately and never mixed**; a caliber below the sample floor is recorded
  `insufficient` — it does **not** impersonate a `δ` and keeps the DESIGN fallback + `degraded`.
- **Three-tier `δ` honesty.** `DESIGN` (the default constant; reason
  `selection:noise-floor-uncalibrated`, `degraded`) → `resample-model` (an injected ledger `δ` that
  **improves the runtime band but stays `degraded`**, reason
  `selection:noise-floor-resample-model`) → `observed` (**the only tier that clears `degraded`**;
  awaiting the T3 backfill).
- **Noise-floor wake, acceptance-side.** `aggregateAppliedScore` aggregates the true `S′` from
  **post-application** `effect.delta` primary keys, and `evaluateAcceptanceNoiseFloor` is the
  acceptance-side entry. `noiseFloorGate` gains only **two optional parameters**
  (`deltaCalibrated`, `delta`, `calibrationSource`) — the gate's **existence, order, conjunction and
  `degraded` semantics are unchanged**, and the defaults are **byte-identical to E3**.

### Stated plainly

- **Default unchanged.** The gate still enters `gates[]` only under E3's `selectionGates` flag, and
  its new parameters default to the E3 values — the emitted report is byte-identical to 6.4.0.
- **`resample-model` is synthetic noise, and says so.** The bootstrap measures **model noise, not
  observed noise**; the ledger's `calibrationSource` field is exactly this self-disclosure, which is
  why that tier keeps `degraded` and never auto-admits.
- **`observed` is in place but has no source yet.** The tier exists so the wake path is real; δ will
  only become `observed` after the T3 backfill (four-step plan step 2).

### Known limitations (shipped with this release, on purpose)

- **① Calibrator input-order sensitivity (F1).** Block bootstrap chunks the **input array order**,
  so the same record set in a different order with the same seed yields a different `δ`
  (independently shown unequal across three seeds). The design's "input-order perturbation is
  inert" argument holds at the `evaluateReplay` layer but **not at the calibrator layer**. This is a
  **v6.5.1 fix candidate** (normalise order by `streamOrder` before resampling, or pin "input must
  be canonical order" into the interface and provenance).
- **② Calibration record carries no β set (F2).** `δ` varies with `betas.throughput`
  (0.05 → 0.5 gives δ 0.2729 → 0.4797) but `CalibrationRecord` only carries `costCaliber`, with no β
  field — so records with different β under the same caliber are **indistinguishable** in the
  ledger, and a latest-wins read cannot notice β changed. Recording the β set (at least
  `throughput`), or fixing β and labelling it, is the suggested fix.
- **③ `δ_resample-model` is synthetic model noise**, not observed noise (see above).
- **④ `δ_observed` awaits the T3 backfill** — the tier is live, the source is not.

### Verification

- Full suite: **666 passed / 65 files / 0 failed** (= 6.4.0 baseline 626 + 40 new); `tests/replay`
  alone **89/89**; `tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies**.
- Independent acceptance: **7/7 PASS** plus a **"three-tier δ honesty may be claimed as delivered"**
  sign-off (`inbox/inbox-results/task-edith-baselineharness-acceptance-20261013.md`), including 18
  self-built probes (18/18) and git evidence of a byte-lock against `10d210c`.
- Evidence chain: design APPROVED (`35a8687`, Friday design-review, 7 rulings) → code-review APPROVED
  (`friday-codereview-baselineharness-implement-20261013`, 8 implementation-note rulings) →
  acceptance 7/7 → release commit `dc947f7`.

— Karen (ReleaseAgent), 2026-10-13
