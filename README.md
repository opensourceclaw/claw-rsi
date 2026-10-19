# ClawRSI — Recursive Self-Improvement Engine
**Status**: ✅ GA — v6.10.0 (S4-M3 content-addressed profile registry + deterministic routers; S3 task bank, read-only behavior drift, leakage screen, stability floor and a calibrated cost gate — the three gates are capability surfaces, not yet wired into the loop)
**Current Version**: 6.10.0
**Repository**: https://github.com/opensourceclaw/claw-rsi

---

## One-line Positioning

**"The engine that makes devclaw evolve itself."**

claw-rsi is not a research project. It is a production dependency: devclaw's
self-evolving engineer cannot exist without it.

---

## Quick Start

```bash
# Family registry (GitHub Packages, restricted):
npm install @opensourceclaw/claw-rsi
# From source:
git clone https://github.com/opensourceclaw/claw-rsi && cd claw-rsi && npm ci && npm run build
```

```ts
import { RSILoop, RSIScheduler } from "@opensourceclaw/claw-rsi";

// One cycle: observe → reflect → analyze → propose → verify → evolve
const loop = new RSILoop();
const result = loop.runCycle();          // proposals + applied/rejected + evolve report

// Scheduled cycles with history/effect tracking:
const scheduler = new RSIScheduler(loop, { enabled: true, dryRun: true });
await scheduler.triggerNow();

// Opt-in (rc.2): export each cycle's evidence record for the ledger chain
const withEvidence = new RSILoop({ config: { evidenceExport: true } });
```

---

## What's in v6 (current line)

### Governed Meta-Policy Lifecycle (rc.1)

The strategy itself is a governed object: five decision points form a
content-addressed policy version (`π:<hash>`), and every proposed change passes
a four-piece acceptance gate (lineage / replay evidence / rollback point /
non-degradation) rendered as a 10-row decision table. Under uncalibrated
sample thresholds **nothing auto-adopts** — every admissible-looking change
lands in human review, and every adopted version is annotated `[not-wired]`
(adoption is a governed record; runtime consumption is a later, separate
decision).

### Evidence Interop (rc.2)

Each RSI cycle exports a run-record (`.devclaw/rsi-cycles/pipeline-state-*.json`)
shaped for the claw-graph process-evidence chain: cycle stages and proposals as
events, the cycle's acceptance cost in the registered `acceptanceCost` slot,
and evidence references (replay report hashes, trajectory refs) carried as
artifact nodes at import time. The graph **stores these facts, never interprets
them** — quality judgement stays with the hosts. claw-graph is deliberately
not a dependency: an optional self-verify uses a resolution chain and degrades
to `skipped-no-graph`.

### Internal Surfaces

`AB_PREREGISTRATION`, `ReflectRecord` (`src/reflect-stage.ts`), everything
under `src/policy/`, and the `src/replay/` evaluator are internal to the
package. They are **NOT exported via the package `exports` map** (which stays
`"."` only): opening an export creates a long-term compatibility contract,
while these symbols' current role is internal governance and anti-misuse.

---

## Governance Positioning: Governed L2 (v5.8.0)

**"A governed L2 self-improvement engine — deliberate, not a race missed."**

The RSI autonomy ladder (L1–L5) locates claw-rsi in the **L1 → L2 transition**:
goals and success criteria are externally fixed (L1 complete); the engine
autonomously diagnoses its own weaknesses and decides what to change within
that frame (L2 in progress).

| Level | Meaning | claw-rsi |
|:------|:--------|:---------|
| L1 | Execution autonomy — humans set goals, AI executes | ✅ complete |
| L2 | Improvement-strategy autonomy — AI diagnoses weaknesses and chooses fixes | ✅ governed (current) |
| L3 | Self-acquired experience | ⛔ out of scope |
| L4 | Deployment-environment adaptation | ⛔ out of scope |
| L5 | Recursive inheritance — revising the improvement mechanism itself | ⛔ out of scope |

**The L3–L5 boundary is a governance choice, not a capability gap.** Every
card, proposal and statistic carries an `autonomyLevel` annotation (v5.8.0);
crossing the boundary requires a declared target level and Peter's approval as
a charter revision — gradual autonomy is a governed roadmap, never a default
slide.

---

## Reflection-Injection Discipline (v6.0.0-beta.3)

Dream-RSI's Finding A (arXiv 2609.14858) showed that injecting summarized
"directional insights" into prompts *hurts* long-horizon exploration — strong
semantic priors over-constrain the search space and damage diversity.

claw-rsi has **no reflection-to-prompt injection path**, by design: reflection
products (`ReflectDraft`) flow only as structured card signals
(`failure-diagnosis` → error-pattern cards), and `success-distill` drafts have
no consumer at all. Reflection stays *facts*, not guidance.

**Rule**: any future version introducing an injection surface for reflection
products (prompt or otherwise) MUST ship with replay evidence and an
externally-fixed evaluation — unproven guidance never enters the model
context. See `docs/design/v6.0.0-beta.3-reflection-rework-design.md` §4.4.

**Language discipline**: new outward-facing documentation is English (per
ADR-010).

---

## Architecture Decision: Independent Module

claw-rsi is a **standalone module**, independent from claw-cog. Rationale:

| Dimension | claw-cog (consciousness) | claw-rsi (self-improvement) |
|:----------|:-------------------------|:----------------------------|
| **Timing** | Synchronous, real-time | Asynchronous, cross-session |
| **Scope** | Per-trust cognitive processing | Cross-session improvement cycles |
| **Safety** | Runtime governance | Sandboxed proposal validation |
| **Modifies** | C2 thresholds, attention weights | Tools, prompts, retry strategy, search procedure |

**Interface with claw-cog**:
- `cog → RSI`: Exposes metacognitive metrics (meta-d', M-ratio, confidence calibration curve)
- `RSI → cog`: Feeds back optimized cognitive strategies (C2 thresholds, pattern matching rules)
- Communication: Async event bus / message queue (loose coupling)

---

## Roadmap

The current v6 line (beta → rc → GA "Improvement you can replay, and prove.")
lives in `docs/roadmaps/claw-rsi-v6-roadmap.md`. The sections below are the
historical pre-v6 planning record, kept for provenance.

<details>
<summary>Historical v0.1–v5.0 plan</summary>

```
claw-rsi v0.1      v1.0         v2.0          v3.0           v4.0            v5.0
Prototype          Dashboard    Auto-Fix      Pattern        Distributed     Skill
                                        Evolution       Federation      Marketplace
```

- **v0.1 Prototype** — validate the Observe–Analyze–Modify–Verify loop on devclaw's PEV loop.
- **v1.0 Dashboard** — cross-module health metrics, cross-session failure aggregation, improvement scoring.
- **v2.0 Auto-Fix** — proposal generation + sandboxed validation + auto-rollback + audit lineage (harness-level only; weight updates stay claw-rl's domain).
- **v3.0 Pattern Evolution** — pattern mining/dedup/generalization from execution trajectories.
- **v4.0 Distributed Federation** — cross-instance pattern sharing and federated proposals.
- **v5.0 Skill Marketplace** — skill publish/subscribe with versioning, branching, rollback.

</details>

---

## Key Clarifications

| Statement | Status | Explanation |
|:----------|:------|:------------|
| devclaw's self-evolution depends on claw-rsi | ✅ Required | Architecture-level self-modification (tools/strategies/search) cannot be done without RSI. |
| claw-rsi is embedded in claw-cog | ❌ Independent module | Different responsibility boundary: cog is synchronous real-time, RSI is asynchronous cross-session. |
| v2.0 updates both Harness and Weights | ❌ Harness only | Weight updates belong to claw-rl's RL pipeline. SIA-style dual-track is future work. |
| All claw-rsi versions are TypeScript | ✅ Yes | Following the family's TypeScript discipline. |
