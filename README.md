# claw-rsi

<div align="center">

**Recursive Self-Improvement for Agent**

*Observe · Analyze · Propose · Verify — improvement you can replay, and prove.*

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Version](https://img.shields.io/badge/Version-6.13.2-blue.svg)](https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.13.2)
[![CI](https://github.com/opensourceclaw/claw-rsi/actions/workflows/ci.yml/badge.svg)](https://github.com/opensourceclaw/claw-rsi/actions/workflows/ci.yml)

</div>

---

## Project Overview

claw-rsi is the **Recursive Self-Improvement engine** for OpenClaw agents: a
governed loop that observes a coding agent's runs, mines failure experience,
proposes improvements to its own harness, verifies every proposal in a sandbox,
and adopts nothing without evidence. **"The engine that makes devclaw evolve
itself"** — devclaw's self-evolving engineer cannot exist without it.

One discipline runs through every release: **improvement you can replay, and
prove.** Nothing auto-adopts under uncalibrated thresholds; missing data is
reported as missing — never fabricated; every adopted change is a governed
record annotated `[not-wired]` until runtime consumption is a separately
approved decision.

### Core Features

| Feature | Description |
|---------|-------------|
| **Six-Stage Governed Loop** | observe → reflect → analyze → propose → verify → evolve (`RSILoop.runCycle()`, schedulable via `RSIScheduler`) |
| **Governed Meta-Policy Lifecycle** (v6.0.0 GA) | The strategy itself is a governed object: five decision points form a content-addressed policy version (`π:<hash>`); four-piece acceptance gate; nothing auto-adopts uncalibrated |
| **Evidence Interop** (rc.2) | Each cycle exports a run-record shaped for the claw-graph process-evidence chain — the graph stores facts, never interprets them |
| **Regularized Evolution E1–E4** (v6.1–6.4) | Candidate evidence six-tuple (no-fabrication semantics) · annealing edit budget + pre-scoring leakage critic · selection-side gates + DomainGuard · structural pruning suggestions (report-only) |
| **Sandbox Apply→Measure Loop** (v6.6.0, dormant default) | One-shot worktree create→apply→teardown; JSON reporter as the only primary metric; append-only run ledger |
| **Replayable Baseline Calibration** (v6.5.0) | Block-bootstrap δ protocol, deterministic PRNG (same input+seed ⇒ byte-identical δ), calibration ledger, three-level δ honesty (DESIGN → resample-model → observed) |
| **Admission Bound** (v6.8.0) | Paired Hoeffding negative upper bound — only `bound < 0` is admissible; evaluator-immutability gate hard-rejects proposals touching the measurement surface; human-ruling exception channel |
| **Experience Mining** (v6.9.0–6.11.0) | Four-layer failure classifier (contract/skill/action/trajectory), experience cards with provenance, human-confirmed promotion for heuristic layers, cross-process atomic pattern store |
| **Environment Abstraction** (S4) | `ContainerEnvironment` with digest-pinned images, rootless-Podman priority, fixed isolation guards; conformance goldens |
| **Task Bank + Profile Registry** (v6.10.0) | Content-addressed immutable `ProfileRegistry`, deterministic (non-agentic) routers, `JsonTaskBank` — the first real `TaskSupplyFace`; temporal-reveal gate, read-only drift detection |
| **devclaw Corpus Interop** (v6.11.0) | Pipeline-state import adapter (strict/derived, idempotent), substage-failure experience cards, verification loop v0.11 (promotion/demotion/decay gates), behavior-vector monitor, actions-runner environment profile |
| **Family Collector Bridges** | Health/coverage/performance collectors for claw-mem, claw-cog, claw-rl, claw-ctx, claw-sec, claw-gov, claw-eva, claw-obs, link, net, neoclaw |
| **Dual Plugin Surfaces** | OpenClaw plugin (`rsi_run_cycle` / `rsi_status`) + pi agent adapter |

### Why claw-rsi?

Agent stacks usually fake self-improvement by re-prompting themselves. claw-rsi
implements the machinery instead:

- **Governed autonomy**: the L1–L5 ladder is a charter, not vibes — crossing a
  boundary requires a declared target level and an explicit charter revision
- **Replay-provable**: δ calibration is deterministic; acceptance gates are pure
  functions; every decision is a recorded artifact
- **No fabrication**: unmeasured usage is "cannot judge", insufficient samples
  are `insufficient-samples`, unverified cards stay `unverified` — never a
  made-up number or a silently green test
- **Signals, not gates (where it matters)**: drift detection and behavior
  monitors are read-only; halting and adoption remain governed decisions
- **Composable**: claw-cog/eva/obs are deliberately *not* baked into the loop —
  the family registers measurements; rsi owns the improvement cycle

---

## Competitive Analysis

We compare claw-rsi against the most common agent self-improvement approaches:
**prompt-level self-critique loops**, **naive auto-apply self-modifiers**, and
**external tuning/optimization services**.

Note: these are approach patterns; claw-rsi is a dedicated, governed RSI
runtime. The comparison highlights where a structured runtime differs from
patterns.

### Comprehensive Comparison

| Dimension | claw-rsi | Prompt self-critique | Naive auto-apply | External tuning services |
|----------|-----------|----------------------|------------------|--------------------------|
| What improves | The agent's own harness (tools/prompts/retry/search), governed | Nothing durable | Config+code, ungated | External model weights/prompt packs |
| Proposal validation | Sandboxed apply→measure with named contrast artifacts | None | Smoke test at best | Vendor-internal |
| Admission math | Paired Hoeffding negative upper bound, loss-direction enforced | None | vibes | Proprietary |
| Replayability | Deterministic δ (block bootstrap + fixed PRNG), append-only ledgers | None | None | Audit logs at best |
| Fabrication policy | Missing data reported as missing | Hallucination risk | Silent divergence | Vendor-dependent |
| Leakage defense | Pre-scoring leakage critic (benchmark markers, lazy mechanisms), FLAG-not-drop | None | None | None |
| Autonomy governance | L1–L5 charter, human-ruling buckets, `[not-wired]` adoption records | None | None | Contractual |
| Evaluator protection | Evaluator-immutability gate over the measurement surface | None | Can modify its own judge | n/a |

### When to Choose Which

| Use Case | Recommended |
|----------|-------------|
| A coding agent that must provably improve its own harness | claw-rsi |
| Improvement adoption under governance (human rulings, charter levels) | claw-rsi |
| Long-horizon exploration without prior-injection harm | claw-rsi (reflection-injection discipline) |
| One-off "critique your answer" polish | Prompt self-critique |
| External weight optimization with vendor SLAs | External tuning service |

### Summary

Prompt-level self-critique approximates the *feeling* of self-improvement;
claw-rsi implements the *machinery* — governed proposals, sandboxed verification,
mathematical admission, deterministic calibration, and an autonomy charter —
and exposes it as replayable evidence.

---

## Governance Positioning: Governed L2 (v5.8.0)

**"A governed L2 self-improvement engine — deliberate, not a race missed."**

The RSI autonomy ladder (L1–L5) locates claw-rsi at the **L1 → L2 transition**:
goals and success criteria are externally fixed (L1 complete); the engine
autonomously diagnoses its own weaknesses and decides what to change within
that frame (L2, governed).

| Level | Meaning | claw-rsi |
|:------|:--------|:---------|
| L1 | Execution autonomy — humans set goals, AI executes | ✅ complete |
| L2 | Improvement-strategy autonomy — AI diagnoses weaknesses and chooses fixes | ✅ governed (current) |
| L3 | Self-acquired experience | ⛔ out of scope |
| L4 | Deployment-environment adaptation | ⛔ out of scope |
| L5 | Recursive inheritance — revising the improvement mechanism itself | ⛔ out of scope |

**The L3–L5 boundary is a governance choice, not a capability gap.** Every
card, proposal and statistic carries an `autonomyLevel` annotation; crossing
the boundary requires a declared target level and Peter's approval as a charter
revision — gradual autonomy is a governed roadmap, never a default slide. The
L3/L4 eligibility standard is frozen in
`docs/l3-l4-eligibility-standard-frozen-20261020.md`.

---

## Reflection-Injection Discipline

Dream-RSI's Finding A (arXiv 2609.14858) showed that injecting summarized
"directional insights" into prompts *hurts* long-horizon exploration — strong
semantic priors over-constrain the search space and damage diversity.

claw-rsi has **no reflection-to-prompt injection path**, by design: reflection
products (`ReflectDraft`) flow only as structured card signals
(`failure-diagnosis` → error-pattern cards), and `success-distill` drafts
have no consumer at all. Reflection stays *facts*, not guidance.

**Rule**: any future version introducing an injection surface for reflection
products MUST ship with replay evidence and an externally-fixed evaluation —
unproven guidance never enters the model context.

---

## Milestones and Progress

| Version | Date | Theme | Status |
|---------|------|-------|--------|
| v6.13.2 | 2026-12-13 | Tool payload now survives the `details` envelope | Current |
| v6.13.1 | 2026-12-04 | Lockfile pinned claw-mem below the required floor |  |
| v6.13.0 | 2026-12-04 | Mem-RSI SIM attempt triplet (V8 2.4) |  |
| v6.12.0 | 2026-11-30 | reload.turnHandover (#7) |  |
| v6.11.0 | 2026-10-20 | devclaw pipeline import adapter + substage-failure experience cards + verification loop v0.11 + behavior-vector monitor — first real devclaw corpus through the loop | |
| v6.10.0 | 2026-10-20 | Content-addressed ProfileRegistry + deterministic routers + JsonTaskBank (first real TaskSupplyFace) + leakage screen + stability floor + CostGate (DISABLED) | |
| v6.9.0 | 2026-10-19 | Experience persistence (4-layer classifier, human-confirmed promotion) + pattern store + S4 Environment abstraction + ContainerEnvironment | |
| v6.8.0 | 2026-10-19 | Paired Hoeffding admission bound + evaluator-immutability gate + human-ruling channel | |
| v6.7.0 | 2026-10-19 | Paired behavior contrast artifacts + dual-axis nomination + evidence-backed pattern cards with reverify notice | |
| v6.6.0 | 2026-10-13 | Sandbox apply→measure loop (dormant default) + append-only measure-run ledger + fail-closed candidate payload loader | |
| v6.5.0 | 2026-10-13 | Replayable δ calibration harness (block bootstrap, deterministic PRNG) + calibration ledger + three-level δ honesty | |
| v6.4.0 | 2026-10-12 | E4: structural pruning suggestions (report-only) + stagnation-directed exploration | |
| v6.3.0 | 2026-10-12 | E3: selection-side gates (noise floor / shaping / cost) + DomainGuard | |
| v6.2.0 | 2026-10-12 | E2: annealing edit budget + stagnation explore reserve + pre-scoring leakage critic | |
| v6.1.0 | 2026-10-12 | E1: candidate evidence six-tuple (no-fabrication semantics) + component taxonomy | |
| v6.0.0 GA | — | Governed meta-policy lifecycle (rc.1) + evidence interop (rc.2) + reflection-injection discipline (beta.3) — documented via RELEASE_NOTES | |
| v5.8.0 | — | Governed L2 positioning, autonomy ladder + autonomyLevel annotations (RELEASE_NOTES) | |
| v5.0.0 | 2026-06-20 | Skill-marketplace-era line (per v0.1–v5.0 plan) | |

### Upcoming

- Wire the three capability gates (leakage screen / stability floor / cost gate)
  into `rsi_loop.ts` (R7) — they are implemented with APIs and tests but **not
  yet called by the loop**; this must not be read as online enforcement
- CostGate enablement requires its own approval after β calibration data
  accumulates (default stays `DISABLED_COST_GATE`)
- Container conformance in CI (`RSI_CONTAINER_TEST_IMAGE`, digest-pinned)
- δ `observed`-level calibration as T3 data backfills (the only level that
  clears `degraded`)
- L3/L4 decisions strictly per the frozen eligibility standard

---

## Installation

### Prerequisites

- **Node.js**: 18 or higher
- **npm**: Latest version
- Optional peer: `@earendil-works/pi-agent-core >= 0.84.2` (pi adapter only)

### Quick Install

```bash
# Clone the repository
git clone https://github.com/opensourceclaw/claw-rsi.git
cd claw-rsi

# Install pinned dependencies (package-lock is committed)
npm ci

# Build the project
npm run build
```

### As OpenClaw Plugin

The plugin **id** is `claw-rsi` (kind `rsi`), entry
`./openclaw_plugin/index.ts`, `activation.onStartup: true` — the
`rsi_run_cycle` and `rsi_status` tools register automatically at gateway
startup. Plugin config schema: `{ "dryRun": boolean (default false),
"workspaceDir": string }`.

claw-rsi is a **standalone (slot-less) plugin**: slot keys (`plugins.slots.`)
only exist for `memory` (claw-mem) and `contextEngine` (claw-ctx).
Self-improvement has no runtime slot, so claw-rsi is enabled by id — the
sanctioned enable path is the plugin CLI, which writes
`plugins.entries.claw-rsi.enabled: true` for you:

```bash
openclaw plugins install <claw-rsi.tgz-or-dir> --force --accept-capabilities
```

If your config uses the exclusive `plugins.allow` list, the id to list is
`claw-rsi`:

```json
{
  "plugins": {
    "allow": ["claw-rsi"]
  }
}
```

### As Pi Agent Plugin

claw-rsi also ships a **pi agent** adapter (`pi_plugin/`). Evaluation and
signal-pull tools are wrapped as pi agent `AgentTool` definitions (TypeBox
schemas); bridge-missing cases degrade gracefully
(`{ available: false }`), never throw.

- **Entry**: `pi_plugin/index.ts`, exported as `./pi` from the package.
- **Peer dependency**: `@earendil-works/pi-agent-core >= 0.84.2`.

### Verify Installation

```bash
# Run the test suite (vitest, 95 test files)
npm test

# Typecheck including replay guards
npm run typecheck

# Check version
node -p "require('./package.json').version"
```

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                          claw-rsi                                  │
│                                                                    │
│   Six-stage governed cycle (RSILoop.runCycle):                     │
│   observe → reflect → analyze → propose → verify → evolve          │
│        │            │          │          │         │        │     │
│        │            │          │          │         │        └─ EvolveReport
│        │            │          │          │         └─ gates: leakage →        │
│        │            │          │          │            domainGuard → noise   │
│        │            │          │          │            floor → shaping →      │
│        │            │          │          │            cost → safety →        │
│        │            │          │          │            plausibility → gov     │
│        │            │          │          └─ sandbox apply→measure +            │
│        │            │          │            admission bound (Hoeffding)         │
│        │            │          └─ ProposalGenerator (annealing budget,          │
│        │            │             explore reserve, dual-axis)                    │
│        │            └─ experience miner (4-layer cards) + PatternLibrary        │
│        └─ Observer + module collectors (mem/cog/rl/ctx/sec/gov/eva/obs/...)      │
│                                                                    │
│   Environment: Workspace | Container (digest-pinned, isolated)     │
│   Task supply: JsonTaskBank (temporal-reveal gate)                 │
│   Policy: content-addressed π:<hash>, governed lifecycle           │
│   Evidence: cycle run-records → claw-graph process-evidence chain  │
│   Streams: .devclaw/rsi-patterns.json · rsi-measure-runs.json ·    │
│            rsi-calibration.json · rsi-cycles/*.json (append-only)  │
└────────────────────────────────────────────────────────────────────┘
     ↗ OpenClaw plugin: rsi_run_cycle / rsi_status (onStartup, dryRun option)
     ↗ pi adapter: same tools as AgentTool definitions
```

---

## Usage

### Basic API

```typescript
import { RSILoop, RSIScheduler } from '@opensourceclaw/claw-rsi';

// One cycle: observe → reflect → analyze → propose → verify → evolve
const loop = new RSILoop();
const result = loop.runCycle();          // proposals + applied/rejected + evolve report

// Scheduled cycles with history/effect tracking:
const scheduler = new RSIScheduler(loop, { enabled: true, dryRun: true });
await scheduler.triggerNow();

// Opt-in: export each cycle's evidence record for the ledger chain
const withEvidence = new RSILoop({ config: { evidenceExport: true } });
```

### Family Collectors

```typescript
import { createMemCollectors, createCogCollectors, createGovCollectors,
         createEvaCollectors, createObsCollectors } from '@opensourceclaw/claw-rsi';
// health / coverage / performance collectors per module feed the Observer
```

### Via OpenClaw Tools

```json
{ "tool": "rsi_run_cycle", "params": {} }
{ "tool": "rsi_status", "params": {} }
```

---

## Architecture Decision: Independent Module

claw-rsi is a **standalone module**, independent from claw-cog. Rationale:

| Dimension | claw-cog (consciousness) | claw-rsi (self-improvement) |
|:----------|:-------------------------|:----------------------------|
| **Timing** | Synchronous, real-time | Asynchronous, cross-session |
| **Scope** | Per-trust cognitive processing | Cross-session improvement cycles |
| **Safety** | Runtime governance | Sandboxed proposal validation |
| **Modifies** | C2 thresholds, attention weights | Tools, prompts, retry strategy, search procedure |

**Interface with claw-cog**: `cog → RSI` exposes metacognitive metrics
(meta-d′, M-ratio, confidence calibration); `RSI → cog` feeds back optimized
cognitive strategies. Communication is async and loosely coupled.

---

## Key Clarifications

| Statement | Status | Explanation |
|:----------|:------|:------------|
| devclaw's self-evolution depends on claw-rsi | ✅ Required | Architecture-level self-modification (tools/strategies/search) cannot be done without RSI. |
| claw-rsi is embedded in claw-cog | ❌ Independent module | Different responsibility boundary: cog is synchronous real-time, RSI is asynchronous cross-session. |
| v2.0 updates both harness and weights | ❌ Harness only | Weight updates belong to claw-rl's RL pipeline. |
| All claw-rsi versions are TypeScript | ✅ Yes | Following the family's TypeScript discipline. |

---

## Testing

```bash
# Run all tests (vitest, 95 test files)
npm test

# Typecheck + replay-guard locks
npm run typecheck
```

---

## Contributing

We welcome contributions from the community!

### How to Contribute

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Development Setup

```bash
git clone https://github.com/opensourceclaw/claw-rsi.git
cd claw-rsi
npm ci
npm test
npm run build
```

---

## License

This project is licensed under the [Apache License 2.0](./LICENSE).

### Why Apache 2.0?

- **Permissive**: Allows commercial use and modifications
- **Safe**: Provides patent protections for contributors
- **Compatible**: Works well with other open source licenses
- **Industry Standard**: Used by Google, IBM, and other major projects

---

## Support

- **Issue Tracker**: [github.com/opensourceclaw/claw-rsi/issues](https://github.com/opensourceclaw/claw-rsi/issues)
- **Discussions**: [github.com/opensourceclaw/claw-rsi/discussions](https://github.com/opensourceclaw/claw-rsi/discussions)

---

<div align="center">

Made with love by the OpenSourceClaw Community

</div>
