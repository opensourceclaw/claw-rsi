# S2 spike — experience persistence

**SPIKE ARTIFACT — not merged into main.** See the deliverable report:
`inbox/inbox-results/spike-report-experience-persistence-20261019.md`.

## Run

```bash
npm run build
node spike/s2-experience-persistence/prototype.mjs
```

Output: `spike/s2-experience-persistence/out/evidence.json`
(and the persisted prototype store `out/cards.json`).

## Files

| File | Purpose |
|---|---|
| `schema.ts` | Minimal four-layer card schema draft (compile-checked against `src`) |
| `ledger/run-a.json` | High-fidelity synthetic run ledger A (contract/action/trajectory failures) |
| `ledger/run-b.json` | Next run B (contract/action recur, skill failure appears) |
| `prototype.mjs` | Chain: mine → persist → restart → reference notice → verify → promotable |
| `out/evidence.json` | Generated evidence used by the report |

## Schema check

```bash
npx tsc --noEmit --strict --target ES2022 --module NodeNext \
  --moduleResolution NodeNext --skipLibCheck spike/s2-experience-persistence/schema.ts
```
