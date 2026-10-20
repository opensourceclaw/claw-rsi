# Release Notes — claw-rsi v6.11.0 (2026-10-20)

## Highlights

- **DevClaw data plane live**: devclaw-pipeline import adapter (strict 16/16 on real corpus) + substage-failure signature producing the first real experience cards.
- **Verification loop (v0.11)**: event-sourced verification ledger; promotion/demotion/decay gates (policy v1); auto/manual verification stats split (L3-2 aligned).
- **Behavior drift monitoring stage-1**: 3-gate alert-only surface over devclaw behavior vectors; baseline snapshot seeded; observation window to 2026-11-03.
- **Second environment**: GitHub Actions runner profile + probe suite; local vs CI comparison measured; migration replay verdict needs-rewrite (6/6 consistent across environments).

## Quality

- 94 files / 883 passed + 1 skipped; typecheck clean.
- Edith acceptance: ACCEPTED-WITH-FINDINGS → P1 (unpushed main) resolved; origin/main = 78d333e + version bump.

## Frozen reference

- L3/L4 eligibility standard frozen at near-zero baseline: docs/l3-l4-eligibility-standard-frozen-20261020.md.
