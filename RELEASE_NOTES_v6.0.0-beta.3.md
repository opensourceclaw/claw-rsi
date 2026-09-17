## Release Highlights

**claw-rsi v6.0.0-beta.3 — Reflection Rework.** The roadmap expected this version to deliver an
"offline A/B conclusion" on the reflection form. That is **not** what shipped, and the difference is
the release. Two premises the version was scoped on were checked against the code and **both turned out
not to hold**: this repository has **no reflection-to-prompt injection path**, and the reflection form
**cannot be expressed on the evaluator's input face**. The deliverable is therefore an honest
**not-determinable report backed by a structural proof**, plus the structure and the discipline that
make a future, genuinely decidable comparison possible.

Compare: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-beta.2...v6.0.0-beta.3

### What this release delivers

- **`ReflectRecord` — a structured branch-fact form** (seven fields). It is additive and **consumed by
  nothing yet**: no consumer path is wired to it in this release.
- **`distillRecords()` and `distill()` now share one private source of terminal records**, which makes
  the two faces structurally unable to drift apart — a stronger property than a test asserting that
  they agree.
- **`AB_PREREGISTRATION` — a pre-registered judgement standard held in code**, not in prose: three
  preconditions, a verdict vocabulary that includes `not determinable`, and the wording discipline
  attached to them.
- **README: a Reflection-Injection Discipline section**, stating plainly that no injection path exists
  by design and that any future injection face must arrive with replay evidence.

### Boundary 1 — the deliverable form, stated plainly

The release delivers **a not-determinable report (with its structural proof), a pre-registered protocol,
and a structured form**. It does **not** deliver the offline A/B the roadmap anticipated. Both premises
the version was scoped on were verified false:

- there is **no reflection-to-prompt injection path** in this repository — reflection flows only to
  error-pattern cards as structured signals, and `success-distill` has no consumer in `src/` at all;
- the reflection form is **not expressible** on the evaluator input face
  (`ReplayEvaluatorInput` has no reflection-form field), so a reflection-form A/B is **structurally
  impossible** in this architecture rather than merely unattempted.

### Boundary 2 — "not determinable" is a legitimate conclusion, not a shortfall

The conclusion is supported by a **structural proof**, and the pre-registration is **registered as a
code constant**. A future claim of an A/B result cannot be made without encountering the preconditions
that were never met, and the wording discipline that goes with them. "We cannot tell yet, and here is
why" is the correct result of this version, and it is reported as such.

### Boundary 3 — no effectiveness A/B was performed

This release contains **no temporary wiring and no comparison logic**. Nothing in this release implies
that any reflection form is **better**, and nothing in this release implies that any reflection form has
been **validated**. The only legitimate verdict vocabulary here contains `not determinable`.

### Boundary 4 — `ReflectRecord` carries facts only

The record holds **seven fact fields** and **no decision trajectory and no annotation**. Labelling the
five strategy values would be inventing data (the beta.1 empty-rule-set rule), so it is not done: a
missing effect reads as **`null` rather than an estimate**, and the precision face is recorded as
**existence only** — its content is not copied.

### Boundary 5 — zero deletion: the existing path is unchanged

The existing **`failure-diagnosis` → error-pattern-card** path behaves identically. Its behaviour is
**byte-for-byte identical across versions** (verified on six scenarios, including the effect-tracker
fallback), and the fourteen existing reflection cases are unmodified and still call `distill()` directly.

### Boundary 6 — bundled mechanism change: the release guard is now explicit

This release also carries `6d51549`, which makes the release workflow's **notes-first guard explicit**:
a missing Release now **fails with an instruction to create it first**, instead of silently
auto-creating one with wrong flags and a machine-generated body (the defect that fired during the
v6.0.0-beta.2 release). It leaves an existing Release untouched, distinguishes auth/network failures,
and **no `--generate-notes` invocation remains anywhere in the workflows**. Same philosophy as the
dist-tag derivation shipped in `51bc1fd`: a rule that was previously upheld by people is now upheld by
the mechanism.

### dist-tag

`6.0.0-beta.3` is a pre-release: it is published under the **`beta`** dist-tag and **`latest` is
untouched** (still `5.8.1`). The release workflow derives the dist-tag from the pre-release segment, so
this holds structurally.

### Verification

- Test suite green on the release commit: **43 files / 429 tests passed**, 0 failed (the 419-test
  beta.2 baseline is unmodified; 10 tests were added); `tsc` and the replay type-guard chain are clean.
- Published tarball: **122 files** — the same count as beta.2, because beta.3 changes existing files
  rather than adding compiled modules. Measured on a clean checkout before release and matched by the
  release workflow's own count.
- Changes in this release: https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-beta.2...v6.0.0-beta.3
