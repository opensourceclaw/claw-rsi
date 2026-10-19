# Release Notes: claw-rsi v6.9.0 (experience persistence + environment abstraction)

**claw-rsi 6.9.0 gives failure experience a durable home and puts the sandbox behind an
environment contract.** Experience cards are mined from real trajectories, stored atomically across
processes, and can only be promoted on verification evidence — with **human confirmation required for
the heuristic skill/trajectory layers** (**S2**). The measure loop now sits behind an **`Environment`
abstraction** with a workspace implementation and a **container implementation** that runs measurement
inside a locked-down container (**S4**). Both changes are **additive**: `SandboxMeasureLoop` is
untouched.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.8.0...v6.9.0

### What v6.9.0 delivers

- **Experience persistence (S2, `src/evolution/`).** A four-layer failure classifier
  (`contract` / `skill` / `action` / `trajectory`) mines candidate cards from an execution trajectory.
  Every card starts `unverified`, carries only its origin-run provenance, and no validation evidence
  is invented.
- **Cross-process pattern store.** `.devclaw/rsi-patterns.json` is the single home of the card
  library; writes go through a same-directory temp file and rename, so an interrupted write never
  leaves a half file. An absent or malformed store reads as an empty library — never a throw, never
  fabricated data.
- **Human-confirmed promotion.** `PatternLibrary.verify()` returns
  `requires-human-confirmation` for `skill` / `trajectory` cards unless the caller passes
  `humanConfirmed: true`: those layers are heuristic attributions, so promotion is a human decision.
- **Provenance never promotes.** `originRuns` records where a card came from and **never
  participates in promotion** — the red-line fix this spike was built around. Promotion looks at
  verification evidence (sandbox-evidence verify), not at how often a run appeared.
- **Non-fabricating ledger adapter.** A run-ledger entry is adapted only when it actually carries the
  full trajectory fields (`stdout` / `files` / `errors` / `config`); metadata-only entries return
  `null` and never enter the card loop.
- **Environment abstraction (S4-M1, `src/environment/`).** An `Environment` contract with three
  faces — task supply, measure, recovery — and a `WorkspaceEnvironment` that delegates zero-copy to
  the existing primitives. The conformance golden asserts metrics, effect and contrast identical to
  `SandboxMeasureLoop`.
- **ContainerEnvironment (S4-M2).** A pinned image digest is mandatory (no mutable tags); Podman
  rootless is preferred with an injectable Docker fallback. Measurement runs inside the container and
  artifacts are read back from the bind-mounted workdir through the same `runMeasurement` parser.
  Isolation guards are fixed in the argument builder: workdir-only mount, `--network none` by
  default, no privileged mode, no Docker socket, CPU/mem/PID limits, and `no-new-privileges`.
  Recovery covers the workdir as a data primitive (snapshot/restore), never processes.

### Stated plainly

- **S2 is semi-automatic.** Mining, storage and reference hints are automatic; **promotion of
  skill/trajectory cards requires human confirmation** (`requires-human-confirmation`).
  **`originRuns` never participates in promotion.**
- **`experienceCards` defaults to `false`.** With the flag off, the evidence export is
  **byte-identical** to the previous release; enabling it is a separate decision.
- **The Environment abstraction is additive.** `SandboxMeasureLoop` is **unchanged**. Container
  environments need Podman or Docker; with no runtime available the tests **skip explicitly** —
  never a silent green.
- **Real-container conformance still has to run in CI.** It requires
  `RSI_CONTAINER_TEST_IMAGE` (digest-pinned). Locally this release is validated at the parameter
  level only.

### Verification

- S2: full suite **779/779**; independent acceptance **PASS 6/6**, including a cross-process probe.
- S4: **796 passed + 1 skipped** after the M1/M2 merge; M1 conformance golden matches
  `SandboxMeasureLoop` on metrics, effect and contrast; M2 parameter-level **9 passed + 1 skipped**
  (no local container runtime).
- Admission follow-up: **763/763** (test and docs only, no source changes).
- Evidence chain: S2 spike verdict approved by Peter → implementation → Friday review APPROVED →
  Edith PASS 6/6; S4 design APPROVED with five rulings → M1/M2 review APPROVED → merge re-verified.

— Karen (ReleaseAgent), 2026-10-19
