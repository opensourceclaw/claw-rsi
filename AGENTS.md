# AGENTS.md — ClawRSI

## Project

recursive self-improvement engine — the engine that makes devclaw evolve itself

## Commands

- `npm run build` — TypeScript compile
- `npm test` — vitest

## Conventions

- TypeScript, English-only code, comments sparse
- Plugin manifest: `openclaw.plugin.json`
- Plugin source: `openclaw_plugin/index.ts`
- Do not bypass tests to land changes

## Red Lines

- Don't exfiltrate private data
- Don't run destructive commands without asking
- When in doubt, ask

## Hook Discipline

- `pre-push` runs from `scripts/family-hooks/` (`core.hooksPath`); verify with
  `scripts/family-hooks/check.sh` (exit 0 = green).
- Gates: non-fast-forward / force / branch-deletion rejected on every ref; a
  `refs/heads/main` push additionally needs an ACCEPTED receipt covering the
  full 40-char push head (`merge-guard-lite.mjs`, devclaw 6e3cd3e9 semantics).
- Client-side ceiling: `--no-verify` skips the hook; GitHub branch protection
  is the final backstop (ADR-FAM-002 Phase C).
- Receipt/claim honesty (protocol 4.7): "no gate rejected" without hooks
  installed must be reported as "no hooks — gate not applicable", never as
  "gates passed".
