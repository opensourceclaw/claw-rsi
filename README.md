# ClawRSI — Recursive Self-Improvement Engine

**Status**: 🚧 Prototype (v0.1)
**Current Version**: 0.1.0
**Repository**: https://github.com/opensourceclaw/claw-rsi (pending)

---

## One-line Positioning

**"The engine that makes devclaw evolve itself."**

claw-rsi is not a research project. It is a production dependency: devclaw v5.2.0 (Self-Evolving Engineer) cannot exist without it.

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
