# Release Notes: claw-rsi v6.0.0-rc.1

**claw-rsi 6.0.0-rc.1 — Governed Meta-Policy Lifecycle.** The first governance-face release of the
v6 line: the meta-policy — *the strategy that governs how this module explores improvements* — becomes
a first-class, versioned, evidence-carrying object. Every future strategy change must pass the same
gate an ordinary proposal passes: replay evidence, version lineage, a rollback point, and
non-degradation. **A strategy change that cannot pass this gate cannot ship.** That is the release.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-beta.3...v6.0.0-rc.1

### What this release delivers

- **`src/policy/` — the policy lifecycle**: content-addressed policy versions (`π:<sha256-16>`, sequence
  numbers are display-only), π⁰ anchored bit-for-bit to the decision-point registry defaults, a
  persistent store (`.devclaw/rsi-policies.json`, additive, damaged entries skipped — never thrown).
- **The four-piece acceptance gate** (`evaluatePolicyChange`, pure function): evidence (a
  replay-report hash that must be **recomputable** — same inputs, same hash), lineage (walk to π⁰,
  cycle-broken), rollback point (baseline + parent), and non-degradation (comparability, per-point
  replayability, β-independence, sample adequacy) — rendered as a 10-row decision table whose every
  row has a constructed negative test.
- **Human-auditable lineage report** (`renderPolicyReport`, pure function, no CLI): every version
  answers — where it came from, which report backs it, how it differs from its parent, whether it
  can roll back, and every honesty annotation, machine-checked by token counts.
- **Workflows language face** (`.github/workflows/` CJK = 0) and the release-checklist tag discipline
  (tag points at the bump commit; tag version == `package.json` version).

### Boundary 1 — zero auto-admission is the deliverable, not a gap

With sample-adequacy thresholds deliberately **unregistered** (inventing a value would be fabricating
data — the same discipline that keeps β uncalibrated), row #7 fires for every evaluable change:
**all strategy changes today resolve to `requires-human-review`.** No path reaches `admissible`. The
gate was implemented to *say that*, not to hide it.

### Boundary 2 — adopted does not mean wired

`[not-wired]` is stamped on **every adopted policy version** and **cannot be turned off** (no switch
exists in the input type; a rogue flag is inert by test). The runtime loop's parameters remain
hardcoded in this release; π's runtime consumption arrives as its own future proposal. Adoption here
is a governed record, not a behavior change.

### Boundary 3 — the gate renders verdicts, never throws

Two implementation-period corrections were made *openly* rather than silently: the #9 inequality
(`betaFreeMargin < deltaVsCurrent`) because the designed literal could never fire and would have let
β-dependent passes through unflagged; and, found in independent acceptance (then fixed and
re-verified at the source): malformed container-level inputs now **reject via row #1** instead of
crashing the gate. The gate's contract — *render a verdict, not an exception* — holds on every
**choice-set** input face we could construct: nested payloads (missing keys, non-finite numbers,
string-typed values) and choice-set containers (`null`, `undefined`, `42`, `{}`, `[]`), across
candidate, current-policy, and report-rendering sides. **33 attack faces, zero throws.**

*Scope note:* that guarantee covers the shape of `candidate.choices` / `current.choices` within a
well-formed top-level call. Passing a malformed **top-level** input (`null` instead of an input
object, `candidate: null`, `versions: null`, `report: null`) still throws — 34 such faces were
constructed and do throw, and a further top-level guard was **not** added in this release. This is
not reachable by a typed caller and the policy surface is internal (not exported from the package
entry), so it is recorded here as a known boundary rather than a resolved defect.

### For auditors

- Decision table rows #1–#10 each have a constructed case with expected values written from the
  design (never back-filled from implementation output).
- The evidence hash whitelists `terms / missing / candidates / deltaVsCurrent` explicitly;
  `bestCandidateId` is report-only and provably does not influence it.
- Internal surfaces (`AB_PREREGISTRATION`, `ReflectRecord`, `src/policy/*`) are documented as
  internal and stay out of the package `exports` map (`"."` / `"./pi"` unchanged, test-asserted).
