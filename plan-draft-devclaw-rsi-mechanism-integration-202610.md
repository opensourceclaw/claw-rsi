# Plan Draft: devclaw–claw-rsi Mechanism Integration Roadmap (2026-10)

- **Author**: Friday (ArchitectAgent) 2026-10-20
- **Status**: Awaiting Peter's approval
- **Trigger condition met**: First batch of real experience cards >0 (2026-10-20, 2 unverified, see the `fa0c2e9` close-out record)
- **Strategic positioning**: Mechanism-layer integration of reusable assets for "1 person + DevClaw"; the data layer (run ledger import + execution-log export) closed the loop today

## Measured Starting Point (the data foundation of this draft, all measured today)

| Item | Value | Source |
|---|---|---|
| devclaw pipeline-state import | 16/16 (53 nodes / 15 edges / 62 gate-docs) | claw-rsi `c730705` receipt |
| execution-log strict round-trip | 16/16 | devclaw `8391d426` receipt |
| First batch of real experience cards | 2 unverified (trajectory layer, actor=Edith) | claw-rsi `fa0c2e9` receipt |
| Drift baseline | insufficient-data (labeled honestly, no fabricated conclusions) | Same as above |

## Phase One: Three Drift Gates → devclaw Pipeline Behavior Monitoring

**Content**: Wire claw-rsi S3 drift detection (behavioral drift + regularized three gates) into the devclaw pipeline runtime to monitor agent behavior streams (commit patterns, acceptance-decision distribution, stage durations).

- Signal definition is the main engineering effort: derive behavior vectors from execution-log (existing schema v1, dual sources)
- Gate semantics unchanged: regularization guards against OOD overfitting; gates only block, they never modify the governance layer
- **Acceptance**: ≥2 weeks of real pipeline runs with zero false-positive records (false-positive assertions reuse the existing S3 test style)
- Dependency: continued accumulation of execution-log (already automated; the finalize hook writes to disk on every run)

## Phase Two: Task Library → inbox Dispatch Suggestions

**Content**: The S3 timestamped task library provides suggestions for devclaw inbox dispatch: historical success rate for similar tasks, rework rate, actor performance (`MinedPattern.actors` already carries this dimension).

- **Decision authority stays with humans**: the system issues suggestions (with an evidence chain), Friday approves dispatch — suggestion rights to the system, decision rights to humans is a hard boundary
- Dependency: Phase One's behavior vectors + the card verification loop (unverified cards do not enter the basis for suggestions)
- **Acceptance**: pilot-period suggestion adoption rate, plus a suggestion-vs-actual-outcome comparison report (measured numbers)

## Phase Three: Environment Abstraction → Customer Environment Migration

**Content**: claw-rsi S4 profiles/routing + the experience migration mechanism become the core of devclaw's external deliverables: adaptation experience from customer environment A migrates to customer environment B.

- Current progress: dual-environment measurement in progress (A = GH Actions runner, one order in flight; C = Mac mini M6, to be connected over the weekend)
- The first tri-state result of the experience migration spike (applicable / not applicable / needs rewriting) will come with the receipt for order A
- This is the technical prerequisite for the "don't brute-force scale, rely on reusable assets" route (2026-09-03 decision)
- **Acceptance**: ≥1 successful cross-environment experience migration case, including rewrite records

## Phase Four: eligibility Dashboard → Externally Credible Narrative

**Content**: Turn the S5 L3/L4 eligibility dashboard into a presentable surface for devclaw: experience count, verification rate, drift baseline, migration records — numbers that speak for themselves.

- Aligned with the core "trustworthy AI engineering" narrative (set on 2026-09-05): deliver living evidence of a "trustworthy, auditable process" to compliance-sensitive customers in Beijing
- The L4 eligibility criteria are frozen together with the approval of this draft, ruling out after-the-fact goalpost moving
- Dependency: data and cases from Phases One through Three

## Guardrails (in force throughout, drawn by Peter)

1. The two governance domains do not merge — claw-rsi supplies capability, devclaw supplies scenarios; the adapter is a bridge, not a fusion
2. devclaw's role division and Peter's final-review authority are not on the revisable surface
3. Mechanism feedback flows only into the runtime, never into the governance layer
4. All externally reported numbers are measured; if there is no data source, say so plainly (USER.md reporting discipline)

## Sequencing and Dependencies

```
Closed today: data layer (import 16/16 + export 16/16 + first 2 cards)
   ↓
In flight: order A (GH Actions second environment) + weekend Mac mini M6 connection
   ↓
Phase One (drift monitoring) ── depends on execution-log accumulation
   ↓
Phase Two (dispatch suggestions) ── depends on Phase One + card verification loop
   ↓
Phase Three (environment migration) ── depends on dual-environment measurement + migration spike
   ↓
Phase Four (eligibility dashboard) ── depends on the first three phases + frozen L4 criteria
```

## Tri-State Declaration

- Fact: all starting-point numbers in this draft come from today's receipts; the content of Phases One through Four is an expansion of the already-approved roadmap (10-19 L4 roadmap + the four approvals at 11:45 on 10-20)
- Inference: phase sequencing and dependencies are based on architectural isomorphism, without schedule estimation
- No data: no staffing/schedule estimates for any phase; each phase will be calibrated by pilot measurements
