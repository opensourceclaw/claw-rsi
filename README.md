# ClawRSI — Recursive Self-Improvement Engine

**Status**: ✅ Active
**Current Version**: 3.0.0
**Repository**: https://github.com/opensourceclaw/claw-rsi

---

## One-line Positioning

**"The engine that makes devclaw evolve itself."**

claw-rsi is not a research project. It is a production dependency: devclaw v5.2.0 (Self-Evolving Engineer) cannot exist without it.

---

## Governance Positioning: Governed L2 (v5.8.0)

**"A governed L2 self-improvement engine — deliberate, not a race missed."**

The emerging RSI autonomy ladder (L1–L5) locates claw-rsi in the **L1 → L2
transition**: goals and success criteria are externally fixed (L1 complete);
the engine autonomously diagnoses its own weaknesses and decides what to change
within that frame (L2 in progress).

| Level | Meaning | claw-rsi |
|:------|:--------|:---------|
| L1 | Execution autonomy — humans set goals, AI executes | ✅ complete |
| L2 | Improvement-strategy autonomy — AI diagnoses weaknesses and chooses fixes | ✅ governed (current) |
| L3 | Self-acquired experience | ⛔ out of scope |
| L4 | Deployment-environment adaptation | ⛔ out of scope |
| L5 | Recursive inheritance — revising the improvement mechanism itself | ⛔ out of scope |

**The L3–L5 boundary is a governance choice, not a capability gap.** Every
card, proposal and statistic carries an `autonomyLevel` annotation (v5.8.0 T4);
any proposal to cross the boundary must declare its target level and pass
Peter's approval as a charter revision — gradual autonomy is a governed
roadmap, never a default slide.

**Why governed L2**: while the field races toward L5, a governed L2 already
produces verifiable, compounding gains — with an auditable chain of custody
for every improvement it makes.

---

## Reflection-Injection Discipline (v6.0.0-beta.3)

Dream-RSI's Finding A (arXiv 2609.14858) showed that injecting summarized
"directional insights" into prompts *hurts* long-horizon exploration — strong
semantic priors over-constrain the search space and damage diversity.

claw-rsi has **no reflection-to-prompt injection path**, by design: reflection
products (`ReflectDraft`) flow only as structured card signals
(`failure-diagnosis` → error-pattern cards), and `success-distill` drafts have
no consumer at all (verified 2026-09-17). Reflection stays *facts*, not
guidance.

**Rule**: any future version introducing an injection surface for reflection
products (prompt or otherwise) MUST ship with replay evidence and an
externally-fixed evaluation — unproven guidance never enters the model
context. See `docs/design/v6.0.0-beta.3-reflection-rework-design.md` §4.4.

---

## Internal Surfaces & Language Discipline (v6.0.0-rc.1)

**Internal surfaces**: `AB_PREREGISTRATION` and `ReflectRecord`
(`src/reflect-stage.ts`) and everything under `src/policy/` are internal to
the package. They are **NOT exported via the package `exports` map** (which
stays `"."` / `"./pi"`): opening an export creates a long-term compatibility
contract, while these symbols' only current role is internal governance and
anti-misuse. Future external needs (e.g. rc.2 evidence interop) will get their
own evaluation before any export is opened.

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

## Version Roadmap

```
claw-rsi v0.1      v1.0         v2.0          v3.0           v4.0            v5.0
Prototype          Dashboard    Auto-Fix      Pattern        Distributed     Skill
                                        Evolution       Federation      Marketplace
                                       
aligns with:       devclaw      devclaw       neoclaw        neoclaw         neoclaw
                   v5.1.0       v5.2.0        v6.0.0         v6.0.0          v6.0.0+
                   Pattern      Self-         Collective     Collective      Collective
                   Library      Evolving      Super-         Super-          Super-
                                Engineer      intelligence   intelligence    intelligence
```

### v0.1 — Prototype (Current)

**Goal**: Validate RSI loop feasibility on devclaw v4.0.0 PEV Loop.

- [x] Project skeleton created
- [x] 12 papers reviewed and documented
- [ ] Proof-of-concept: complete Observe-Analyze-Modify-Verify cycle
- [ ] First input signal: neoclaw dispatch history from claw-mem
- [ ] Design document finalized

**Dependencies**: devclaw v4.0.0 ✅, claw-mem v5.0.0 ✅, claw-cog v5.0.0 ✅

### v1.0 — Dashboard (2026 Q3)

**Aligns with**: devclaw v5.1.0 (Lifelong Pattern Library)

**Core capabilities**:
- Cross-module health metrics collection (claw-mem hit rate, claw-rl training curve, claw-cog calibration)
- Cross-session failure pattern aggregation (from neoclaw v5.0.0 Typed Failure Signal)
- Improvement potential scoring — tells Pattern Library "where to extract patterns"
- CLI health report output via devclaw

**Dependencies**: all v5.0.0 TS ✅

### v2.0 — Auto-Fix (2026 Q4)

**Aligns with**: devclaw v5.2.0 (Self-Evolving Engineer) — **core dependency**

**Core capabilities**:
- Improvement proposal generation (harness-level: tools, prompts, retry strategy)
- Sandboxed proposal validation via PEV Loop Verify phase
- SAHOO-style Goal Drift Index (integrated into claw-gov L6)
- Auto-rollback on metric regression
- Proposal audit lineage (claw-mem provenance)

**Key constraint**: Harness updates only — weight updates remain claw-rl's domain.

**Dependencies**: claw-gov v5.0.0 ✅

### v3.0 — Pattern Evolution (2027 Q1)

**Aligns with**: neoclaw v6.0.0 (Collective Superintelligence — early phase)

**Upgrade from**: v2.0's "parameter tuning" to "pattern library evolution"
- Pattern mining from execution trajectories (REVERE-style distillation)
- Pattern dedup/merge/generalization (CoEvoSkills-style)
- Cross-project pattern cross-validation

### v4.0 — Distributed Federation (2027 Q1-Q2)

**Aligns with**: neoclaw v6.0.0 (Collective Superintelligence — mid phase)

**Core capabilities**:
- Cross-instance pattern sharing via claw-link (A2A protocol)
- Federated improvement proposals via claw-net (negotiation state machine)
- Pattern quality ranking via claw-trust (reputation network)

### v5.0 — Skill Marketplace (2027 Q2+)

**Aligns with**: neoclaw v6.0.0+ (Collective Superintelligence — late phase)

**Core capabilities**:
- Skill publish/subscribe via claw-gov L1-L6 auditing
- Version management, branching, rollback
- Dependency graph between skills

---

## Key Clarifications

| Statement | Status | Explanation |
|:----------|:------|:------------|
| neoclaw v5.0.0 Self-Evolution depends on claw-rsi | ❌ Not required | neoclaw v5.0.0 Self-Evolution is **parameter-level** (dispatch optimization, threshold tuning). Depends on claw-rl + claw-mem, both already v5.0.0 ✅ |
| devclaw v5.2.0 Self-Evolution depends on claw-rsi | ✅ Required | devclaw v5.2.0 Self-Evolution is **architecture-level** (self-modifying tools/strategies/search). Cannot be done without RSI. |
| claw-rsi is embedded in claw-cog | ❌ Independent module | Different responsibility boundary: cog is synchronous real-time, RSI is asynchronous cross-session. |
| v2.0 updates both Harness and Weights | ❌ Harness only | Weight updates belong to claw-rl's RL pipeline. SIA-style dual-track is future work. |
| All claw-rsi versions are TypeScript | ✅ Yes | Following claw-cog project structure. |

---

## Version Dependencies

```
claw-rsi v0.1
├── devclaw >= v4.0.0 ✅
└── claw-mem >= v5.0.0 ✅

claw-rsi v1.0
├── devclaw >= v5.1.0
├── claw-mem >= v5.0.0 ✅
├── claw-cog >= v5.0.0 ✅
├── claw-rl >= v5.0.0  ✅
└── neoclaw >= v5.0.0  ✅

claw-rsi v2.0
├── devclaw >= v5.2.0
├── claw-gov >= v5.0.0 ✅
└── v1.0 deps

claw-rsi v3.0
├── neoclaw >= v6.0.0
└── v2.0 deps

claw-rsi v4.0
├── claw-link >= v0.1.0 ✅
├── claw-net >= v0.1.0 ✅
└── claw-trust >= v0.1.0

claw-rsi v5.0
├── Project Grid full stack
├── claw-gov L1-L6
└── claw-mem provenance + graph
```
