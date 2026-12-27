## [6.13.2] - 2026-12-13

### Fixed

- **Tool payload now survives the `details` envelope** (`7c22f13`, #12): both plugin faces
  returned `details: {}` while the MCP `content` text carried the full JSON payload.
  Dataplane sweeps read the structured face first, so a truthy empty object surfaced as
  "answered, no payload" even though the answer was complete. `details` is widened to
  `unknown` and carries the payload (`details: payload ?? {}` in the OpenClaw plugin; the
  computed result, including the error path, in the pi adapter).

### Changed

- Dependabot: `openclaw` aligned to 2026.12.1 to clear a critical advisory (`7baf7f1`, #13).

### Documentation

- `docs/`: mem-RSI design and v6.13.1 release notes (`56742d6`); CRSI/SIM absorption and the
  2026-11-17 behavioural-signals input (`ef8eeac`).

## [6.13.1] - 2026-12-04

### Fixed

- **Lockfile pinned claw-mem below the required floor** (`ec31b2b`): `package-lock.json`
  pinned `node_modules/claw-mem` to 7.10.1 while the v6.13.0 SIM attempt triplet needs
  claw-mem >=7.11 (`recordCardAttempt` / `backfillCardAttempt` / `getCardAttemptStats`).
  `npm ci` installs strictly from the lock, so every CI run failed on the three
  claw-mem contract-lock tests even though local acceptance passed (that tree had
  7.12.0 installed and the lock was never re-synced). Lock now pins 7.12.1.

### Tests

- `tests/version-consistency.test.ts` asserts the locked claw-mem version is >=7.11.0
  and that `resolved` carries the locked version, so this divergence fails at test
  time instead of after a release. Negative-verified: reverting the lock entry makes
  the assertion fail.

## [6.13.0] - 2026-12-04

### Added

- **Mem-RSI SIM attempt triplet (V8 2.4)** — claw-rsi now writes the prediction/backfill triplet onto claw-mem's pre-existing card attempts (`recordCardAttempt` / `backfillCardAttempt`, mem v7.11+), through the established `ErrorPatternSink` direct-connect face. claw-mem is unchanged (zero modifications, ticket boundary).
  - `AttemptSink` write/read face on `MemoryManagerSink` (`recordAttempt` / `backfillAttempt` / `getAttemptStats`; defensive: pre-v7.11 mem ⇒ `{ ok:false, reason:"unsupported" }`; no card-storage logic duplicated).
  - `src/attempt-ledger.ts` — claw-rsi-side ledger (`.devclaw/rsi-card-attempts.jsonl`) carrying what claw-mem's schema cannot: `evaluationRounds`, `baselineFlipRate`, `regressedIds`; append-only, immutable completions, no after-the-fact predictions.
  - `RSILoop` wiring (`config.simAttempts` / `predictedIssueIds` / `attemptEvaluation`, default off): pre-registers attempts in the propose stage (before verify/adoption) for the finding-cards backing this cycle's proposals; backfills at verify's end only when evaluation evidence is supplied.
- **Honest-backfill gate (arXiv 2611.39847 countermeasures)** — `backfilled:true` is written to claw-mem only when ≥2 evaluation rounds agree on fixed/missed (eval feedback instability) AND `baselineFlipRate` was measured (fixes do not accumulate); otherwise the mem-side attempt stays non-backfilled and is excluded from `getCardAttemptStats` (no noise archived as gain). Untargeted regressions are recorded in the local ledger: claw-mem's backfill partition requires `fixed ∪ missed ⊆ predictedIssueIds`, so regressions cannot ride in mem's `missedIds` — a `regressedIds` slot proposal is listed for the V8.1 mem schema (mem side untouched).

### Notes

- Ticket premise corrections: the installed claw-mem API is `recordCardAttempt(cardId, opts)` / `backfillCardAttempt(cardId, runId, opts)` (v7.12.0), not the `recordCardAttempt({runId, predictedIssueIds})` shorthand; ImprovementProposals carry no per-proposal issue ids, so `predictedIssueIds` is host-supplied — the loop never fabricates issue identity.
- 20 new tests, including a real-claw-mem contract lock (duplicate `runId` rejected, partition rejection, backfilled-only stats). Full suite: 939 passed / 1 skipped in the acceptance environment; `tests/actions-runner-probe.test.ts` is environment-dependent (pre-existing failure, reproduces on the v6.12.0 baseline) and unrelated to this change.

## [6.12.0] - 2026-11-30

### Added

- **reload.turnHandover (#7)** — manifest opts into OpenClaw 2026.11.5 turn handover on reload.

### Fixed

- **Security (#6)** — critical Dependabot alerts (tar / proxy-addr) cleared via openclaw 2026.11.12 and overrides; residual bundled-npm/undici items documented in `docs/security/dependabot-exemptions-20261130.md`.
- **Source install (#6)** — registry-resolved lock (no local link), nested plugin build, ESM/NodeNext plugin entry at `claw_rsi_plugin/dist/index.js`.
- **claw-cog 7.0.0 / zod 4.6.7 (#8)** — dependency alias bumped and the zod exemption removed.

### Changed

- GitHub Actions checkout/setup-node/upload-artifact upgraded to v7; CI Node 24.

## [6.11.0] - 2026-10-20

### Added

- **devclaw-pipeline import adapter** (`src/interop/devclaw_adapter.ts`) — strict/derived mapping of devclaw pipeline-state into claw-rsi trajectories; idempotent batch import; no fabricated errors/files (16/16 real corpus imported).
- **devclaw substage-failure signature** (`experience_miner.ts`) — first real experience cards from devclaw corpus (trajectory layer, actor-aware).
- **Verification loop v0.11** (`verification_ledger.ts`, PatternLibrary) — append-only verification event ledger, promotion/demotion/decay gates (policy v1: 3 runs/2 successes/60%/2 sources), scenarioKey merge guard, auto/manual stats split.
- **Behavior vector monitor** (`diagnostics/behavior_vector_monitor.ts`) — 3-gate alert surface over devclaw pipeline behavior vectors (alert-only, observation window 2026-10-20 → 11-03).
- **Actions-runner environment profile** — 3-tier environment routing (local/container/actions-runner), probe suite, first cross-environment comparison (local vs CI, migration verdict needs-rewrite 6/6 consistent).

### Context

First release with real devclaw corpus flowing through the RSI loop: 16 execution-logs -> 16/16 strict parse -> 1 scenario card (unverified) -> drift baseline insufficient-data (honest). Eligibility standard for L3/L4 frozen at docs/l3-l4-eligibility-standard-frozen-20261020.md.

## [6.10.0] - 2026-10-20

### Added

- **S4-M3 `ProfileRegistry` (content-addressed, immutable)**: the single source of truth is `.devclaw/harness-profiles/<profileId>/<version>/<contentHash>/profile.json`; a `profileId@version` may be registered at most once, while different versions of the same id can coexist; `list()` **reads only `summary.json`** and never loads profile bodies; **no dual writes** (a future git mirror can only be an optional read-only mirror).
- **Deterministic routing (ruling 4)**: `SingleProfileRouter` / `RegimeTagRouter`; routing is **non-agentic**, deterministic and cost-bounded; derived regime tags are accepted only above a conservative confidence threshold (default **0.8**), below which they are treated as no regime and fall back to the default.
- **TaskEnvelope pass-through + evidence annotation**: regime / reveal stamp pass through with the task envelope; cycle-evidence gains an **environment annotation facet** (additive).
- **S3 task bank v1 (`JsonTaskBank`)**: **the first real `TaskSupplyFace` implementation**; tasks carry `admittedAt`, an optional initial measured difficulty baseline, regime tags and a reveal stamp; missing provenance stays cold start—**no fabricated difficulty scores, no fabricated stamps**. Temporal-reveal gate: when a query sets `notBefore`, only tasks whose reveal stamp exists and is `<= notBefore` are returned; no stamp means exclusion.
- **Behavioral drift detection (read-only)**: groups task run results by regime and compares two equal-length consecutive windows; signals when the success-rate shift reaches the threshold **or** the dominant success pattern changes. Pure function, deterministic, **read-only**—writes no ledger, changes no verdicts.
- **trajectory monitor**: aggregates task run results for drift detection to consume.
- **Leakage screening (pre-scorer)**: runs **before** `ProposalScorer`; candidates encoding task/session/run-specific content are flagged and **scoring is deferred**; rules + heuristics, uncertain hits always **FLAG**, never silently dropped.
- **Stability floor**: repeated measurements yield δ_observed (default 95th percentile, median aggregation) for the admission inequality `ΔS >= −δ_observed`; fewer than two repetitions is explicitly **cold-start**, no fabricated δ.
- **CostGate calibration (DISABLED by default)**: `ΔCost <= β0 + β1 · max(ΔS, 0)`; evaluation is a pure function, β calibrated as a conservative envelope over measurement pairs; the default admission path still uses `DISABLED_COST_GATE`.

### Changed

- `WorkspaceEnvironment` / `ContainerEnvironment` adapted to the task bank and TaskSupplyFace extensions; `cycle-evidence` gains environment annotations (additive); `src/index.ts` exports the new modules.

### Verification

- Hands-on verification on the merged tree: **839 passed + 1 skipped** (skip = M2 real-container suite, no runtime), `tsc` **0 error**.
- S3: 819/820 (1 skip) → Friday review APPROVED → Edith acceptance **PASS 6/6** (including P1 merge pre-check).
- S4-M3: **20/20 side-checked**, covered on the merged tree.

### Known limitations (honest entries, declared per release)

- **The three gates are capability facets, not yet wired in**: leakage screening / stability floor / cost gate are implemented with APIs and tests, but **`rsi_loop.ts` does not call them yet** (wiring awaits R7 closure)—**must not be read as already executing online**.
- **CostGate DISABLED by default**: always passes; enabling requires **separate approval** after β calibration data accumulates.
- **Real-container conformance still to be run in CI**: requires setting `RSI_CONTAINER_TEST_IMAGE` (digest-pinned).
- **Drift detection is read-only**: it is a signal facet and does not change measurement verdicts; **task bank v1 is the first real TaskSupplyFace**.

## [6.9.0] - 2026-10-19

### Added

- **S2 experience persistence (semi-automatic loop)**: adds a four-layer failure classifier and experience-card mining (`contract` / `skill` / `action` / `trajectory`; `src/evolution/experience_miner.ts`). Each card carries only source-run provenance and starts in the `unverified` state—**no fabricated verification evidence**.
- **Cross-process pattern store**: `.devclaw/rsi-patterns.json` (`src/evolution/pattern_store.ts`) is the sole home of the experience-card library; writes go through a temp file in the same directory + rename (atomic), so interruption leaves no half-written file; a missing/malformed store reads as an empty library—no throwing, no fabrication.
- **Human-confirmed promotion**: `PatternLibrary.verify()` requires `humanConfirmed: true` for the `skill` / `trajectory` layers, otherwise returning `requires-human-confirmation`—these two layers are heuristic attributions, so promotion must be confirmed by a human.
- **Provenance separated from promotion (red-line fix)**: `originRuns` serves only as a provenance record and **never participates in promotion**; promotion looks solely at verification evidence (sandbox evidence validation).
- **run-ledger adapter**: adapts only entries that genuinely contain complete trajectory fields (stdout/files/errors/config); metadata-only entries return `null` and therefore do not enter the card loop (`src/evolution/run_ledger_adapter.ts`).
- **S4 Environment abstraction**: the `Environment` interface has three facets—task supply / measure / recovery (`src/environment/types.ts`); `WorkspaceEnvironment` is a zero-copy delegation, and its conformance golden matches `SandboxMeasureLoop`'s metrics/effect/contrast.
- **`ContainerEnvironment` (S4-M2)**: image digest pinning enforced (mutable tags forbidden); Podman rootless preferred, Docker injectable as fallback; measurement runs inside the container and is read back via the bind-mounted workdir through the same `runMeasurement` parser; isolation guards fixed: only the workdir is mounted, `--network none` by default, no privileged, no docker socket, CPU/mem/PID limits, `no-new-privileges`; recovery covers only workdir data primitives (snapshot/restore) and does not touch processes.

### Changed

- `experienceCards` evidence export switch (default `false`): when off, `evidenceExport` is **byte-for-byte unchanged**.
- `SandboxMeasureLoop` **zero changes**: Environment is an additive abstraction; existing sandbox paths stay as they were.
- Design doc shipped with the library: `inbox/inbox-design-review/detailed-design-environment-abstraction-20261019.md`.

### Verification

- S2: full suite **779/779**; Edith acceptance **PASS 6/6** (including cross-process probes).
- S4: after merging M1/M2, personally verified **796 passed + 1 skipped**; M1 conformance golden matches `SandboxMeasureLoop` metrics/effect/contrast; M2 parameter-level 9 passed + 1 skipped (no container runtime on this machine).
- admission followup: `763/763` (tests + docs, no source changes).

### Known limitations (honest entries, declared per release)

- **S2 is semi-automatic**: automatic mining/persistence/citation hints; promotion at the `skill`/`trajectory` layer **requires human confirmation** (`requires-human-confirmation`); `originRuns` never participates in promotion.
- **`experienceCards` is off by default**: when off, exports are byte-for-byte unchanged; turning it on is a separate decision.
- **Environment is additive**: `SandboxMeasureLoop` has zero changes; container environments require Podman/Docker, and without a runtime tests **explicitly skip** (never silently turn green).
- **Real-container conformance still needs to be run in CI**: requires setting `RSI_CONTAINER_TEST_IMAGE` (digest-pinned); only parameter-level verification was completed locally.

## [6.8.0] - 2026-10-19

### Added

- **Admission threshold: paired Hoeffding negative upper bound (A, `src/sandbox/admission.ts`)**: adds an **admission decision** layer on top of P1's behavioral contrast records — `bound = Δ̂ + √(2·ln(K·T/δ)/m)`, **`admissible` only when bound < 0**. `Δ̂` takes the **loss direction** of the primary metric (`candidate − reference`, lower is better); candidates whose loss increases are never admitted. Non-negative or `+∞` ⇒ `admissible:false`, **records are kept, only annotated**. Defaults `δ=0.05`, `K=3`, `T=1`, `m=1`; a single round needs **Δ̂ ≲ −2.9** to possibly pass the gate (conservative stance); **paths through the gate: raise `validationSamples` (more fresh samples) or significantly reduce loss**. `validationSource` marks both the construction source and the independent measurement source for independence auditing.
- **Admission evidence surface**: `contrast.admission` in `.devclaw/rsi-measure-runs.json` records `{rule, deltaHat, bound, admissible, validationSource, delta, m}`; cycle evidence export (when `candidateEvidence` is enabled) attaches `candidates[].admission` to each proposal — **no measurement source means no export, never fabricated**; if there is no primary-metric pairing, the entire admission surface is absent.
- **`evaluatorImmutability` gate (C, `ProposalValidator`)**: proposals touching protected surfaces are **hard-rejected**, reason `evaluatorImmunity:protected-surface`. Default protected surfaces: `src/sandbox/measure-runner.ts`, `src/effect-tracker.ts`, `src/replay/acceptance-score.ts` (exact or path-prefix matching, configurable).
- **Human-ruling exception channel**: a protected-surface proposal marked `requiresHumanRuling: true` is still **not auto-adopted** — the gate rejects it with `evaluatorImmunity:requires-human-ruling`, and `RSILoop._evolve` routes it to the `EvolveReport.humanRuling` bucket instead of `validated`/`rejected`. It stops at the human-ruling surface; what is blocked is automatic adoption, not the institutional change process.

### Changed

- `src/interop/cycle-evidence.ts`: exports the admission decision on the latest measurement contrast (additive).
- `src/rsi_loop.ts`: added `humanRuling` bucket routing (additive).
- Design doc shipped with the library: `docs/design/admission-bound-evaluator-gate-design.md`.

### Verification

- Full `npx vitest run` **762/762** (same value personally verified during implementation and after merging into main).
- Independent acceptance **PASS 5/5** (including empirical baseline probes).
- Both changes are additive: existing effect decisions, policy gates, role gates and `[not-wired]` markers are unchanged.

### Known limitations (honest entries, declared per release)

- **admission is a marking face; it does not change effect determination**: it only answers "can this candidate pass the negative upper bound", and yields no new effect conclusion.
- **The `evaluatorImmutability` gate appears only when touched (additive-absent)**: for proposals that do not touch the protected face, `gates[]` is **byte-for-byte identical** to before C.
- **`requiresHumanRuling` is never auto-adopted**: it only routes the proposal into the human-ruling bucket.

## [6.7.0] - 2026-10-19

### Added

- **Paired behavior contrast (P1, `src/sandbox/contrast.ts`)**: the sandbox's before/after measurements land as a **named artifact**, `BehaviorContrast` — matched-config reference face + applied candidate face + per-dimension behavioral differences + concrete steps. It is a **record, not a score** (following the AB_PREREGISTRATION convention), and serves as an input face for the replay evaluator; `MeasureRunEntry` gains an optional `contrast`, and `cycle-evidence` derives a `*-contrast` ref for every measured candidate.
- **Dual-axis nomination (P2, `ProposalGenerator`)**: proposals gain an optional `dimension` (`invariant` | `domain`). When `dimensions` is configured, each selected module **emits one independent card per axis** — the same weakness is nominated twice and **not merged**, so domain special cases cannot contaminate the invariant track; when unconfigured, the original single-track path is preserved (no axis label, one card per module).
- **Evidence-backed pattern cards + re-verification on reuse (P3, `PatternLibrary`)**: `MinedPattern` gains optional `applicableSituation` / `supportingEvidence`; on storage, `verification` is stamped according to evidence — **no evidence means `unverified`, never promoted** (`promotable()` returns only evidence-backed cards; unverified cards remain queryable). Any reuse must carry `PATTERN_REVERIFY_NOTICE` ("facts in the library are hypotheses and must be re-verified against current evidence"); both `reference(id)` and `getPatterns()` return that notice.
- **Delivery-form cost + form contract gate (P4, off by default)**: `ProposalScorer` gains a `formCost` dimension (resident prose is most expensive → skill > script > subagent > plugin-hook); at equal expected benefit, **on-demand forms rank ahead of resident instructions**, while an undeclared form keeps neutral cost and legacy scores. `ProposalValidator` gains a **flag-gated** `formContract` gate with three hard rejections: on-demand form missing a trigger line / resident instruction containing template placeholders (`{{ }}` / `${ }`) / referencing a script that is not bundled; with the flag off, `gates[]` is **verbatim identical** to before P4.
- **Paired-execution threshold `minScore` (`SandboxMeasureLoop`)**: default `0` = **gate closed** (no filtering at all); paired execution is dropped only when the candidate payload **carries a `score` below the threshold** — **a payload without `score` is never gated** (no declared metric, no blocking). `CandidatePayload.score` is an optional field; absent means legacy behavior.

### Changed

- `src/interop/cycle-evidence.ts`: derives an evidence ref for every measured candidate from P1's contrast artifacts.
- `tests/interop/derive-evidence-refs-contrast.test.ts`: locks the `*-contrast` ref to be **verbatim identical** to the on-disk `contrastId`, ensures only candidates in this cycle's PROPOSALS bucket contribute refs, and that failed entries (no contrast) produce no ref.

### Verification

- Full `npx vitest run` **736/736** (implementation phase) → **739/739** (Edith lightweight re-check; confirmed zero changes in `src`).
- Independent acceptance **PASS 5/5** (including an end-to-end probe: the sandbox measurement's paired contrast genuinely surfaces through `deriveEvidenceRefs`).
- Quality chain: Peter plan approval (08:56) → Jarvis implementation → Friday review APPROVED → Edith acceptance PASS 5/5 → wrap-up review APPROVED → Edith re-check.

### Known limitations (honest entries, declared per release)

- **P4 `formContract` is off by default**: `flag-gated, default off`; when disabled, proposal validation behavior is verbatim identical to v6.6.0, and enabling it is a separate decision.

## [6.6.0] - 2026-10-13

### Added

- **Sandbox apply→measure loop (`src/sandbox/`, dormant by default)**: `apply-runner.ts` performs create→apply→teardown inside a **disposable worktree** (try/finally guarantees cleanup, no residue on exceptions, **zero writes to the mainline**); `measure-runner.ts` runs the measurement command with the **JSON reporter as the sole primary metric** (coverage is secondary and best-effort — missing means the key is absent, **never filled with 0**); `run-ledger.ts` writes `.devclaw/rsi-measure-runs.json` (**append-only**, failed entries leave a five-element trace: `who/when/which/command/provenance`); `measure-loop.ts` orchestrates "label priority + budget cap + circuit breaker + δ_observed feed-in".
- **Candidate artifact loader (`payload.ts`)**: `CandidatePayload` is loaded from an external artifact; **path escapes** (absolute paths / `..` segments / escape after normalize) and **malformed payloads** (non-object / missing fields / empty files) are uniformly **fail-closed**.
- **Explicit measurement command template (DEV-1 ruling)**: the default runner requires the command to contain the `{jsonOutputFile}` **token**, replaced before execution with the actual output path for this measurement (different for before/after); **command without the token ⇒ `outcome:"failed"`**, and the error **directly provides a correct example containing the token** (fail-closed and actionable — no silent appending, no tool-bound magic rewriting).
- **Label priority (caller-side ruling)**: the regression guard (`after.failed > before.failed` ⇒ `regressed`) **always comes first** → `improved` (test-type only + `declaredMetric` present and measurable + relative >5%) → otherwise `neutral`; `declaredMetric` missing/non-measurable ⇒ **neutral** (no declared metric, no claim of improvement). `EffectTracker.classify` unchanged.

### Changed

- `src/scheduler.ts`: added `shared.sandboxLoop?` + a post-`triggerNow` loop — the measurement loop is isolated by an overall try/catch, so **a measurement-side failure can never interrupt the RSI propose main loop** (R7; recovery after tripping the breaker is via `reset()` only, and must be manual).
- `src/replay/calibration-ledger.ts`: `CalibrationRecord` gains an optional `scoreCaliber?` (**additive**), and `resolveCalibrationDelta` gains an optional third parameter `expectedScoreCaliber` (**default = existing behavior unchanged verbatim**, zero impact on existing resample / caliber-less records); records carrying scoreCaliber **can only be resolved when the caller explicitly asks for that caliber** (caliber-matching gate, R2).
- `src/effect-tracker.ts`: `EffectRecord` gains an optional `provenance?` (**additive**; zero impact on existing read paths).
- `src/index.ts`: export the sandbox module (additive).
- `.gitignore`: +`.tmp/` (R6, isolates worktree noise).

### Verification

- Full `npx vitest run`: **712 passed / 70 files / 0 failed** (= v6.5.0 baseline 666/65 **+46 cases / +5 files**: +42 sandbox-loop unit tests + 4 DEV-1 token cases; **zero changes to existing cases**); `npm run typecheck` rc=0; `npx tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies** (only Node built-ins `child_process`/`fs`/`path`).
- Independent acceptance **M1-M10 PASS** + **DEV-1 targeted re-verification R1-R4 PASS** (**zero deviations / zero red-line violations**): real worktree + real vitest command through one `SandboxMeasureLoop` cycle, before 666 → after 679 **recomputable digit-for-digit**, worktree burned after use (`git worktree list` shows only the main line), zero writes to the main line, R2 caliber-gate negative control, R7 breaker isolation, determinism (digit-for-digit identical for n≥2).
- Evidence chain: design APPROVED (`5e05efc`, design-review 7 rulings) → code-review APPROVED ×2 (impl + DEV-1 micro-fix) → acceptance PASS ×2 → closing commit `51a5160` (15 files +1810/-1).

### Known limitations (honest entries, declared with the release)

- **①Dormant shipping**: `enabled=false` by default; the measurement loop **does not run automatically with the package** — enabling it (**flipping the switch + fixing the cadence/budget**) is a **separate decision gate** (Peter decides).
- **②Payload author gate**: candidate instantiation = **a human / an offline draft that has passed code-review** (external artifact); the loop **only applies, never generates**, and there is **no auto-generation path this cycle**. Running a payload test = executing payload code (with local node privileges); **the "measurement loop does not touch the network" red line does not govern network access by code inside the payload** — v6.6.0 mitigation = author gate + full ledger + zero writes to the main line.
- **③`provenance=sandbox-measured` (not a production runtime state)**: of the form `sandbox-measured:<runId> worktree <sha>, not merged`; δ_observed is booked and clears degraded **only under the same `scoreCaliber`** (`tests-passed`/`coverage-lines`) **and with ≥30 samples** — **better none than dubious**. At a cadence of 6h×3 candidates, the first `observed` entry could unlock **at the earliest after ~10 cycles (≈2.5 days)**.
- **④Measurement command contract**: the default runner requires the command to contain the `{jsonOutputFile}` token, **fail-closed if missing** (the error message includes the correct form); the run-ledger `command` field records **the effective command after substitution** (the actual execution surface, recomputable verbatim, not the author's manuscript).

## [6.5.0] - 2026-10-13

### Added

- **Repeatable evaluation baseline harness (δ calibration protocol, `src/replay/calibrator.ts` pure module)**: **block bootstrap as primary** (`blockLength` defaults to 5) + **plain bootstrap as control**; `δ = max(std, (p95−p5)/2)` **maximized across sampling methods ∧ across candidates** (conservative maximum, better wide than narrow); inline `mulberry32` deterministic PRNG ⇒ **same input, same seed ⇒ δ recomputable verbatim**. The constants (`CALIBRATION_N_DEFAULT=1000`／`BLOCK_LENGTH_DEFAULT=5`／`SEED_DEFAULT=0x9e3779b9`／`MIN_SAMPLES=30`) are marked "conservative defaults, pending data backfill".
- **Calibration ledger (`.devclaw/rsi-calibration.json`, append-only)**: self-contained records `{calibrationSource, n, blockLength, window, blockSpread, plainSpread, deltaCalib, seedSet, costCaliber, generatedAt}`; `resolveCalibrationDelta(costCaliber)` reads directly on wake-up; **the two cost calibers (`rsi-native` / `host-tokens`) are calibrated separately and never mixed**; samples < `MIN_SAMPLES` ⇒ `insufficient` (records "insufficient samples", **does not masquerade as δ**, stays DESIGN + degraded).
- **Three-tier δ honesty scheme (ruling R1)**: `DESIGN` (default constant; reason `selection:noise-floor-uncalibrated`, `degraded`) → `resample-model` (δ injected from the ledger, **improves the runtime δ but still `degraded`**, reason `selection:noise-floor-resample-model`) → `observed` (**the only tier that clears `degraded`**; pending T3 backfill).
- **Noise-floor wake-up (acceptance side)**: `aggregateAppliedScore` aggregates the true source S′ by primary key from **post-application** `effect.delta`; `evaluateAcceptanceNoiseFloor` is the acceptance-side entry point — `noiseFloorGate(sPrime, deltaCalibrated, delta, calibrationSource)` adds **only +2 optional parameters**, **defaults equal E3 verbatim** (zero changes to the gate's existence/order/conjunction/`degraded` semantics); pre-selection is always `degraded` (not wired into ProposalScorer).
- **Tests**: 4 new test files (`tests/replay/`: `acceptance-score` / `calibrator` / `calibration-ledger` / `baseline_harness_golden`) — **40 cases** in total (three states, deterministic recomputability, four negative locks against illegal perturbation, golden byte lock).

### Changed

- `noiseFloorGate` gains a `calibrationSource` input parameter; exports `RESAMPLE_MODEL_SOURCE` / `OBSERVED_SOURCE` / `CalibrationSource` and the calibration surface (`src/index.ts` / `src/replay/index.ts`).
- **Repo hygiene (OBS-BH-1)**: `520e05d` `git rm --cached docs/.DS_Store` + `.gitignore` (following the devclaw CX-7.1 precedent).

### Verification

- Full `npx vitest run` **666 passed / 65 files / 0 failed** (= v6.4.0 baseline 626 + 40 new); `tests/replay` surface run alone **89/89**; `npx tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies**.
- Independent acceptance **7/7 PASS** + **the "δ three-tier honesty regime can be claimed as landed" close-out verdict** (`inbox/inbox-results/task-edith-baselineharness-acceptance-20261013.md`, including 18 self-built probes 18/18); `git diff 10d210c`: E1's two fixtures and `package.json`/lock 0 diff.

### Known limitations (honest entries, declared per release)

- **① Calibrator is sensitive to input order (F1)**: block bootstrap chunks by **input array order** ⇒ same record set, same seed, only the order differs ⇒ different δ (Edith empirically confirmed all unequal across 3 seeds). The design §2.4 argument that "input-order perturbation has no effect" holds at the `evaluateReplay` layer (empirically confirmed byte-identical JSON), but **does not hold at the calibrator layer**. **v6.5.1 fix candidate** (canonically sort by `streamOrder` before resampling, or nail "input must be in canonical order" into the interface and provenance).
- **② Calibration records do not include the β set (F2)**: δ varies with `betas.throughput` (0.05→0.5 ⇒ δ 0.2729→0.4797), yet `CalibrationRecord` has only `costCaliber` and **no β field** ⇒ calibration records with the same caliber but different β are **indistinguishable** in the ledger, and taking latest cannot detect that β has changed. Recommend recording the β set (at least `throughput`) or freezing β and annotating it.
- **③ `δ_resample-model` is synthetic model noise**: what block/plain bootstrap injects is **model noise**, **not observed noise** — self-disclosed at the record level (the `calibrationSource` field is designed for exactly this), so it **does not clear `degraded`**.
- **④ `δ_observed` awaits T3 backfill**: the `observed` tier is in place but **has no source today**; step ② of the four-step plan (T3 backfill) promotes it to state ③.

## [6.4.0] - 2026-10-12

### Added

- **Structural pruning suggestions (`RSIConfig.structuralPruning`, off by default)**: **report surface only** —— the pure function `evaluatePruning` produces structured pruning **suggestions** (`pruningSuggestions` attached to `EvolveReport` / `CycleRecord`), **no automatic deletion execution path anywhere in the repo** (`_apply` remains a v0.1 no-op; suggestions are only set/exported, with no consumer). Eligibility rules: **fewer than 3 valid effect records within the window** (`PRUNE_MIN_SAMPLES`) ⇒ `insufficient-samples` (null); **zero effect records** ⇒ null (**routed to the E2 exploration reserve**, symmetric discipline); **any positive gain** (`effect === "improved"` ∨ primary-key delta > ε) ⇒ ineligible (**conservative: any sign of gain blocks pruning**).
- **Stagnation-directed exploration linkage (explore first, prune later)**: `_exploreReserveSet` reuses E2's `isStagnant`; pruning suggestions for targets in the set are marked `suppressed:true` (`suppressed ⇒ null`) —— explore first, prune later, mutually hedging.
- **Self-contained suggestion rows (audit chain)**: `{target, component, window{sampleCount,minSamples,windowSize}, evidenceRefs, gainSummary}` —— `evidenceRefs` are **real record ids**, `component = TARGET_TO_COMPONENT[target]` (no fabricated component-level aggregation).
- **Tests and fixtures**: three new test files —— **27 cases** in total (positive/negative eligibility checks / audit-chain fields / suppression controls / golden byte lock).

### Changed

- New flag `RSIConfig.structuralPruning` (default `false`); the export surface follows the **`candidateEvidence` ∧ `structuralPruning` dual-flag** rule (same convention as E2's `rejections`: evidence-surface extra keys share the export switch).
- The centralized constants surface explicitly marks "**conservative defaults, pending data backfill**": `PRUNE_WINDOW=10`, `PRUNE_MIN_SAMPLES=3`, `PRUNE_GAIN_EPS=0.0` (count-window semantics consistent with the E2 `isStagnant` precedent).
- **Zero branching in the OFF state**: flag false ⇒ no `pruningSuggestions` key, `gates[]` always three gates → **output in the off state is byte-for-byte equivalent to 6.3.0**.

### Verification

- Full `npx vitest run` **626 passed / 61 files / 0 failed** (= v6.3.0 baseline 599 + 27 new); `npx tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies**.
- Independent acceptance **7/7 PASS** (`inbox/inbox-results/task-edith-v640e4-acceptance-20261012.md`, including 12 self-built probe sets 12/12); relative to `26fb9fb`: E1's two fixtures and `package.json`/lock 0 diff.

### E-line wrap-up (E1–E4 → v6.1.0–v6.4.0)

- **Regularized Evolution engine-side delivery complete across all four phases**: E1 evidence sextuple (v6.1.0) → E2 annealed edit budget + Leakage Critic (v6.2.0) → E3 selection-side three gates × ModularRSI verification gate (v6.3.0) → **E4 structural pruning suggestions + deepened directed exploration (v6.4.0, this release)**.
- Shared discipline confirmed phase by phase across all four: **layered feature flags (off by default) + golden-chain locking in the OFF state (rc.3 → v6.1.0 → v6.2.0 → v6.3.0 → v6.4.0) + GAI read-only + zero new dependencies + constants surface marked "conservative defaults pending backfill"**.
- **Registered item**: "reverse-exploration priority" not implemented (Friday ruled it a scope cut; if activation is needed after T3 data backfill, `_exploreReserveSet` priority is a one-line change; does not constitute an acceptance-criteria gap).
- **`v7.0.0` number reserved** (version renumbering filed at `042e338`): 7.x is used only for future architecture-level changes.

## [6.3.0] - 2026-10-12

### Added

- **Selection-side three gates (`RSIConfig.selectionGates`, off by default)**: **non-compensatory Boolean conjunction** `floor(S′ ≥ S★−δ) ∧ c ∧ DomainGuard` — the three gates **veto independently**, **scores cannot buy cost exemptions**; the facade is inserted after the DomainGuard slot reserved in E2 and before the existing three gates (final order `[leakage?] → [domainGuard?] → [noiseFloor, shaping, cost?] → safety → plausibility → governance`). Sub-gates: ① **δ noise floor** `noiseFloor` (`S′ < S★−δ` ⇒ reject, **equality falls on the pass side**; `S′` has no source ⇒ `skip-degraded`; δ uncalibrated ⇒ `degraded` + `selection:noise-floor-uncalibrated`); ② **within-band shaping score** `shaping` (`w_s·ΔS − w_c·ΔC + w_n·ν > 0`, ν = structural novelty `component ∈ Kstr`, **`cog` → context-management-class edits always have ν = 0**); ③ **out-of-band cost constraint** `cost` (`ΔC ≤ β0 + β1·ΔS`, rsi-native accounting `AcceptanceCost.cycles+attempts`; **β-involved passes are marked `provisional`**).
- **DomainGuard (`RSIConfig.domainGuard`, off by default)**: the ModularRSI verification-gate trio merged into a **single gate with three segments** — `programCheck` (program check) / `generalizationReview` (generalization diff review; `CrossProjectValidator` **not wired up**, R5) / `executionVerification` (execution verification); segment-level `pass`/`skipped-degraded`/`fail` surfaced **transparently** into `segments`; **fail-open** (rejects only on explicit structural failure), **read-only** (GAI red line).
- **Additive gate-name extension**: `GateName` adds `"domainGuard"|"noiseFloor"|"shaping"|"cost"`; `GateResult` adds `segments?`/`degraded?`/`provisional?` (carried only by E3 gates; the three E1/E2 gates do not carry them). Consumers read known gate names and ignore unknown ones (rc.2 tolerant-parsing spirit).
- **Rejection bookkeeping surface extension**: the top-level `rejections` key expands from the single `leakageCritic` flag to **any rejection-type flag** (`leakageCritic` / `selectionGates` / `domainGuard`) — all off ⇒ key absent ⇒ **byte-for-byte equivalent to E2**.
- **Tests and fixtures**: added `tests/selection_gates.test.ts` (327 lines), `tests/noise_floor_calibration.test.ts` (54 lines), `tests/rsi_loop_e3_golden.test.ts` (145 lines) — **34 cases** in total (independent veto / ν precedents / three calibration states / golden byte lock).

### Changed

- Two new flags (`RSIConfig.selectionGates` / `RSIConfig.domainGuard`, both defaulting to `false`, following the `evidenceExport` layering precedent); `candidateGateInputs` **wiring seam** — gates **wake up as sources are fed in** (zero gate-code changes).
- The centralized constants surface explicitly marked **"DESIGN constant, NOT a measured value"**: `SELECTION_S_STAR=0`, `NOISE_FLOOR_DELTA=0.02`, `SHAPING_W_S/W_C/W_N=1.0`, `COST_BETA0=0.0`, `COST_BETA1=0.1`, `MODULE_SCOPE_WINDOW=1`, `STRUCTURAL_NOVELTY_COMPONENTS`.
- **Zero branching in the OFF state**: both flags false ⇒ neither is added to `gates[]` → **OFF-state output is byte-for-byte equivalent to 6.2.0 E2 OFF** (E1's two fixtures and `package.json`/lock show 0 diff relative to `b6d555f`).
- **No duplicate gate building**: regression detection reuses the existing `auto_rollback` (ex-ante gate vs ex-post regression, complementary and non-overlapping); generalization judgment only declares the `CrossProjectValidator` wiring slot (pattern-level → diff-level upgrade listed as R5, not pre-implemented).

### Verification

- Full `npx vitest run` **599 passed / 58 files / 0 failed** (= v6.2.0 baseline 565 + 34 new); `npx tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies**.
- Independent acceptance **7/7 PASS** (`inbox/inbox-results/task-edith-v630e3-acceptance-20261012.md`, including 14 self-built probe groups 14/14).

### Honesty items (S′ and calibration sources "not yet available" today)

- Candidate-level `ΔS` (S′) has **no source today** ⇒ Gate 1 degrades when unsourced (no guessing, no fabricated candidate scores); `δ`/`β0`/`β1` are **DESIGN constants, not measured values**; **ProposalScorer is not wired up** —— **gate skeleton first, awakened by configuration once the source is built** (zero gate-code changes).

## [6.2.0] - 2026-10-12

### Added

- **Annealed edit budget (`RSIConfig.annealingBudget`, off by default)**: `annealingBudget(t, bMax, bMin, horizon)` pure function——cosine annealing `b_t = b_min + 0.5·(b_max−b_min)·(1+cos(π·min(t,T)/T))`; `t=0 ⇒ b_max`, `t=T ⇒ b_min`, `t>T` holds at `b_min`, **monotonically non-increasing** on `[0,T]`; edits per round `effectiveN = min(maxN, floor(b_t))`——**intersected with the existing `maxN`, the hard cap is never relaxed**. Round `t` is fed by `_evolve`'s monotonic round counter (R1); `horizon ≤ 0` defensively returns `b_min`.
- **Stagnation detection + unexplored-component reservation (RRSI supplementary item 4)**: `isStagnant(recentProgress, w, δ)`——true when progress over the last w rounds ≤ δ; **insufficient data (< w rounds) ⇒ false, never faking stagnation**. When stagnant and the flag is on, `floor(b_t·exploreReserve)` slots are carved out of `effectiveN` for targeted exploration of **unexplored targets**——pure **selection-surface protection**: priority placement within the natural candidate pool, **no synthesis of unsourced candidates** (empty slots are dropped for that round, A1); reserved candidates must still pass the critic and the three existing gates.
- **Ex-ante Leakage Critic (`RSIConfig.leakageCritic`, off by default)**: `validate()` adds a **4th gate**, placed at **`gates[0]` (before scoring)**; two groups of structural rules——**A. Benchmark-specific content** (`rationale`/`title` hits the benchmark marker word list `benchmark`/`held-out`/`test set`/`eval set`/`evaluation set`/`leaderboard`) ⇒ `leakage:benchmark-specific`; **B. Lazy mechanisms** (`action ∈ {disable, remove}`) ⇒ `leakage:lazy-mechanism`. **fail-open**: rejects only on explicit structural hits, passes everything else (no guessing, no fabricated accusations); **read-only** on candidates (GAI red line), never rewriting the evaluated content.
- **Structured rejection reasons recorded (R5 = B2')**: `EvolveReport.rejections?: CandidateRejection[]` (self-contained rows `{proposalId, component, hypothesis, gate, reason}`, gate/reason taken from the **first failing gate**) → `CycleRecord.rejections?` top-level additive key (attached under the **same flag** as `candidateEvidence`, whole key omitted when empty; unknown key to claw-graph, `importRunLedger` **tolerates it on import**). **E1's six-tuple/six fields unchanged**, E1's two fixtures (`rsi-cycle-minimal.json` / `rsi-cycle-candidates.json`) untouched (git-verified by the acceptor).
- **Tests and fixtures**: added `tests/proposal_generator_budget.test.ts` (206 lines), `tests/proposal_validator_leakage.test.ts` (162 lines), `tests/rsi_loop_e2_budget_leakage.test.ts` (246 lines)——**41 cases** in total (annealing curve/intersection/four-state matrix/byte lock/gate order/word list).

### Changed

- Two new flags (`RSIConfig.annealingBudget` / `RSIConfig.leakageCritic`, both defaulting to `false`, following the `evidenceExport` layering precedent); `GateName` union additively extended with `"leakage"`; `EvoTarget` gains the runtime enum `EVO_TARGETS` (single source of truth).
- Six constants centralized and explicitly labeled "**conservative defaults, pending data backfill**": `EDIT_BUDGET_B_MAX=3`, `EDIT_BUDGET_B_MIN=1`, `EDIT_BUDGET_HORIZON=20`, `STAGNATION_WINDOW_W=3`, `STAGNATION_DELTA=0.02`, `EXPLORE_RESERVE=0.2` (**side by side with, not mixed into**, the existing `BUDGET_WINDOW`/`CONVERGENCE_WINDOW`; semantically independent).
- **Zero branching in the OFF state**: `annealingBudget` false ⇒ `generate` uses `maxN` directly (no annealing computation); `leakageCritic` false ⇒ `gates[]` is exactly v6.1.0's three gates → **output in the disabled state is byte-for-byte equivalent to 6.1.0**.

### Verification

- Full `npx vitest run` **565 passed / 55 files / 0 failed**; `npx tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies** (`package.json`/lock: 0 lines of diff).
- Independent acceptance **8/8 PASS** (`inbox/inbox-results/task-edith-v620e2-acceptance-20261012.md`, including 14 sets of self-built probes); group D real-package interop tolerates importing the `rejections` key.

## [6.1.0] - 2026-10-12

### Added

- **E1 evidence sextuple (`candidateEvidence`, off by default)**: `CycleRecord` gains a top-level additive key `candidates?` — every row always carries the keys `component`/`hypothesis`/`accepted`, with optional `diffRef`/`scoreDelta`/`costDelta`. **No fabrication** semantics (design §4): no source ⇒ **omit the key**; record present but value missing ⇒ **explicit `null` + warning**; NaN/∞ ⇒ `null`; **never zero-fill**. **Negative evidence retained**: iterate all candidates in `evolve.proposals` (not just validated ones), rejected candidates are logged with `accepted:false`; `evolve === null` or empty candidates ⇒ omit the whole key. Order-preserving determinism.
- **Component taxonomy**: `ComponentTag` closed-set whitelist of 9 values + `isComponentTag` guard + total-function mapping `TARGET_TO_COMPONENT` (mem→memory / cog→context-management / rl→control-flow / harness|protocol→config), annotated "conservative defaults, pending data backfill"; `SCORE_DELTA_PRIMARY_KEYS` follows the same convention (standard snapshot's three keys take priority).
- **Flag layering**: outer `RSIConfig.evidenceExport` (existing since rc.2) + inner `RSIConfig.candidateEvidence` (default `false`); **cand-off output is byte-for-byte identical to 6.0.0** (C1′ byte lock `tests/fixtures/rsi-cycle-minimal.json` untouched, independently verified by the acceptor).
- **Tests and fixtures**: `tests/cycle-evidence-candidates.test.ts` (groups A–C) + ON-state lock `tests/fixtures/rsi-cycle-candidates.json` (with anchors notes); group D real-package interop smoke extended — the top-level `candidates` key is **tolerated on import** by the real `claw-graph` `importRunLedger` (`status=imported`, not leaked into run-root attrs).

### Changed

- **Version renumbering on record** (Peter's ruling, 2026-10-12): E1–E4 stay on the **6.x** line (v6.1.0 / v6.2.0 / v6.3.0 / v6.4.0), `v7.0.0` reserved for future architecture-level changes; the `v7 E1` / `v7-e1` identifiers in historical receipts map to this 6.1.0 line, recorded in the schedule document header (`042e338`).
- Both call sites (`src/scheduler.ts`, `src/capability/rsi-capability.ts`) pass through `includeCandidates: config.candidateEvidence`.

### Verification

- Full `npx vitest run` **524 passed / 52 files / 0 failed**; `npx tsc --noEmit` rc=0; `npm run build` rc=0; **zero new dependencies**.
- Independent acceptance **8/8 PASS** (`inbox/inbox-results/task-edith-v7e1-acceptance-20261012.md`); group D real-package smoke `RESULT: PASS`.

## [5.5.5] - 2026-09-06

### Fixed

- **Dangling re-export fix in the published package** (issue #1): removed the dangling NeoclawBridge re-export in `src/index.ts` pointing at an implementation deleted in v4.1.0, along with its orphaned hand-written declarations — top-level `import ... from "claw-rsi"` hit module-not-found at runtime. The plugin entry points on both the claw_rsi_plugin and pi_plugin sides now use the existing graceful-degradation pattern (dynamic import), so `rsi_pull_signals` returns `{ available: false }` instead of throwing when the bridge is missing; rework round R1 also excised the ownerless build tree dist_ts/ (files/bin point at dist/, 8 tarball leftovers reduced to zero).

## [5.5.4] - 2026-08-30

### Changed

- **Dependency declaration cleanup**: `claw-mem` switched from `file:../claw-mem` to `npm:@opensourceclaw/claw-mem@^7.4.2` (registry-based, aligned with the claw-cog/claw-ctx pattern); `neoclaw` removed from `file:../../neoclaw` and moved to optional peerDependencies (`>=6.20.0`, `peerDependenciesMeta.optional`), so consumers no longer pull in local file dependencies transitively.

## [5.5.0] - 2026-08-23

### Added

- **`rsi_run_cycle` optional parameter `includeProposals`** (`pi_plugin/`): when `true`, exposes the full `proposals` array (`ImprovementProposal[]`, including id/domain/riskLevel/description) so consumers (e.g. the matrix-pi decision loop) can perform real proposal normalization; omitted/`false` returns an unchanged shape. Added `tests/pi-run-cycle-include-proposals.test.ts` with 4 cases.

## [5.4.0] - 2026-08-22

### Added

- **pi agent adapter** (`pi_plugin/`): tools wrapped as pi `AgentTool` definitions (TypeBox schema), `package.json` exports `./pi`, `tsconfig.pi.json` isolates type checking. Depends on `@earendil-works/pi-agent-core >= 0.84.2` (peer), `@sinclair/typebox` (dev).

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [5.3.0] - 2026-08-09

### Added
- **HistoryStore**: Unified persistent store queryable by module/action/risk/effect/status/time
- **PatternAnalyzer**: Action effectiveness, module hotspots, recurring issues, category correlations
- **SuccessRateStats**: Success rate by targetModule/action/risk/pairs + ROI ranking
- **RLFeedback**: claw-rl learning signals (positive/negative/neutral) from history
- Scheduler auto-records proposals to HistoryStore + rsi_status includes historySummary

### Changed
- 161 -> 186 tests (25 new), package.json: 5.2.0 -> 5.3.0

## [5.2.0] - 2026-08-09

### Added

- **EffectTracker** (`src/effect-tracker.ts`): Before/after metrics recording with automatic effect classification
  - `storePending()`/`recordAfter()`: Capture and compare metrics snapshots
  - Effect classification: >5% gain = improved, >5% drop = regressed, otherwise neutral
  - Persistence to `.devclaw/rsi-effects.json` with load support
- **ProposalScorer** (`src/proposal-scorer.ts`): Proposal scoring by impact × effort × risk
  - impact: gap between currentValue and expectedValue
  - effort: based on EvoAction (tune=easy, replace=hard)
  - risk: based on EvoRisk (low=0.9, medium=0.5, high=0.2)
- **ProposalQueue** (`src/proposal-queue.ts`): Proposal lifecycle management
  - Status: pending → approved → applied → verified / rejected / rolled_back
  - `next()` returns highest-scored approved proposal
  - Full status filtering via `getAll(status?)`
- **Scheduler Effect Tracking**: triggerNow() captures before/after health snapshots for applied proposals
- **rsi_status tool**: Now includes effect tracking summary

### Changed

- `RSIScheduler.getStatus()` now includes `effects: EffectSummary`
- `RSIScheduler` constructor accepts optional `Observer` parameter
- `package.json`: 5.1.0 -> 5.2.0
- Plugin manifests: 5.1.0 -> 5.2.0

### Test Results

- Build: Clean
- Tests: 161 passed (137 existing + 24 new)

## [5.1.0] - 2026-08-09

### Added

- **RSIScheduler** (`src/scheduler.ts`): Automatic scheduled RSI cycle trigger with interval-based execution
  - Configurable interval (default: 6h), dry-run mode (default: true), max proposals per cycle (default: 5)
  - `start()`/`stop()`: Manage scheduled execution
  - `triggerNow()`: Immediate cycle trigger with optional dry-run override
  - `updateConfig()`: Runtime configuration changes
  - `getStatus()`: Full state reporting (status, lastRun, nextRun, config)
- **3 DevClaw Plugin Tools**:
  - `rsi_run_cycle`: Trigger an RSI cycle with dry-run support
  - `rsi_status`: Report scheduler state, last cycle, and health snapshot
  - `rsi_pull_signals`: Pull health metrics and analysis report
- **Capability Layer**: RSICapability integrates scheduler with start/stop/status methods

### Changed

- `RSICapability` now creates RSIScheduler automatically
- Capability interface (`IRSICapability`) includes scheduler methods
- `package.json`: 5.0.1 -> 5.1.0
- Plugin manifest: 5.0.1 -> 5.1.0

### Test Results

- Build: Clean
- Tests: 137 passed (119 existing + 18 new)

## [5.0.1] - 2026-08-05

### Fixed

- Plugin manifest: version sync 3.0.0 -> 5.0.1
- Plugin manifest: activation.onStartup set to true
- Plugin manifest: added rsi_status tool to contracts
- package.json version: 5.0.0 -> 5.0.1

## [5.0.0] - 2026-06-20

### Added

- **IRSICapability**: DevClaw capability layer migration (`src/capability/`)
  - `IRSICapability` interface with `runCycle()`, `getStatus()`, `pullSignals()`
  - `RSICapability` implementation wrapping RSILoop
- **DevClaw inbox protocol**: project-level inbox structure
- **Governance collectors**: `gov_collectors.ts` for claw-gov metrics

### Changed

- **BREAKING**: Migrated to DevClaw Plugin Tool architecture
- Plugin manifest format updated to OpenClaw standard
- CLI entry point updated for DevClaw integration

### Tests

- 119 tests across 15 test files

## [4.2.0] - 2026-06-19

### Changed

- **BREAKING**: Removed REST API (PatternQueryAPI) - returned to pure component approach
- Removed `src/api/` (server.ts, routes.ts, index.ts)
- Removed `src/store/pattern_store.ts`
- Removed `src/cortex/cross_domain.ts`
- Removed express dependency
- Removed CLI --serve command
- Removed neoclaw_bridge (incorrect dependency direction)

### Note

claw-rsi now returns to pure component/library approach.
neoclaw/devclaw/deepclaw should import claw-rsi directly.

## [4.1.0] - 2026-06-19

### Added

- PatternQueryAPI: Express REST API for pattern queries (7 endpoints)
- PatternStore: JSON file storage for mined patterns (using claw-mem)
- CrossDomainPatterns: cross-project pattern recognition via Jaccard similarity
- CLI: `rsi serve [port]` command to start PatternQueryAPI

### Changed

- *Reverted in v4.2.0*

## [4.0.6] - 2026-06-19

### Fixed

- RSI data collection fixes

## [4.0.5] - 2026-06-19

### Added

- neoclaw collectors

## [4.0.4] - 2026-06-19

### Added

- eva, obs, link, net collectors

## [4.0.3] - 2026-06-19

### Added

- sec + gov collectors

## [4.0.2] - 2026-06-19

### Added

- ctx_collectors for claw-ctx

## [4.0.1] - 2026-06-19

### Fixed

- ESM fix build

## [4.0.0] - 2026-06-08

### Changed

- **Major**: Migrated from CommonJS to ES Modules
- Added `"type": "module"` to package.json
- Compatible with devclaw ESM ecosystem

## [3.0.1] - 2026-06-19

### Fixed

- ESM/CommonJS compatibility: removed stale CommonJS `.js` build artifacts from `src/`
  (conflicted with `"type": "module"` in package.json)
- Added missing `memCacheSizeCollector` export in `mem_collectors.ts`
- Fixed test assertion in `tests/evolution.test.ts` (message text mismatch)

## [3.0.0] - 2026-05-31

### Added

- **Pattern Evolution** (`evolution/`): 4 new modules for pattern learning:
  - `PatternMiner`: Extract coding patterns from execution trajectories (5 extractors: api_usage, architecture, code_style, error_recovery, config_pattern)
  - `PatternMerger`: Jaccard similarity dedup (threshold 0.7), frequency merging, pattern generalization
  - `CrossProjectValidator`: Multi-project verification gate (≥2 projects required)
  - `PatternLibrary`: mine→merge→validate→store pipeline with type/confidence queries and auto-trim (max 100)
- **ExecutionTrajectory types**: Structured trajectory format with commands, files, errors, config changes

### Tests

- 101 vitest tests across 6 test files (18 new for pattern evolution)

### Dependencies

- Zero external npm dependencies (pure heuristic algorithms)

## [2.0.0] - 2026-05-31
