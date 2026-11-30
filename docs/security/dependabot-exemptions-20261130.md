# Dependabot remediation and exemptions — 2026-11-30

Source-install / security batch for claw-rsi. Dependabot reported **138 open alerts**
(2 critical, 43 high, 81 medium, 12 low) across the root and nested plugin lockfiles.
This batch removes the criticals and every alert with a safe fix; the residual below is
either a dependency of the npm CLI bundled inside openclaw (not the plugin runtime path)
or has no patched version available to this package.

## Actions taken

| Area | Change |
|---|---|
| `claw_rsi_plugin` | Added `openclaw@^2026.11.5` devDependency; regenerated the lock. Resolution moved openclaw 2026.5.28 → **2026.11.12**, tar 7.5.15 → **7.5.22**, proxy-addr 2.0.7 → **2.0.8**, undici 8.3.0 → **8.12.3**, express 5.2.1 → **5.3.0**, zod → **4.6.7**. |
| `claw_rsi_plugin` overrides | `minimatch@^11.0.1`, `glob@^14.0.7`, `ip-address@^10.7.7`, `@tufjs/models@^5.0.3`, `undici@^8.14.0` pinned globally (see package.json). Nested `npm.undici` / unreachable `npm-packlist` / `ignore-walk` pins were dropped in the follow-up commit — npm refuses to force conflicting ranges inside the bundled CLI tree (verified empirically). |
| Root overrides | Same five global pins added to the root `package.json` in the follow-up commit. |
| Root lock | Re-resolved `claw-cog` / `claw-ctx` / `claw-mem` from the registry (no `link: true` entries); removed the local-path symlink that failed the dependency boundary scan. |
| CI | `actions/checkout`, `actions/setup-node`, `actions/upload-artifact` moved to the current v7 majors. |

## Audit snapshot after this change

| Lockfile | Critical | High | Moderate | Low | Total |
|---|---:|---:|---:|---:|---:|
| root `package-lock.json` | 0 | 3 | 17 | 0 | 20 |
| `claw_rsi_plugin/package-lock.json` | 0 | 1 | 17 | 0 | 18 |

`npm audit fix` cannot reduce the remaining entries: npm treats the bundled CLI tree as
immutable, and the two no-fix packages have no release that satisfies both the advisory and
their dependents' ranges.

## Residual exemptions

| Package | Severity | Path | Reason / review |
|---|---|---|---|
| `undici` 6.29.0 | high | `node_modules/npm/node_modules/undici` (bundled in openclaw's npm CLI) | Not loaded by the plugin or gateway runtime; it is the package manager's own HTTP client. The npm CLI ships its bundled tree as-is, so neither `overrides` nor `npm audit fix` can replace it. Re-check when openclaw bumps its bundled npm. |
| `undici` 6.29.0 | high | root `node_modules/npm/node_modules/undici` | Same bundled-CLI tree as above. |
| `@opensourceclaw/claw-cog` / `zod` 3.25.76 | high | root `node_modules/claw-cog`, `node_modules/zod` | `claw-cog` declares zod 3.x; the advisory covers constrained-collection validation and has no patched 3.x release. `fixAvailable: false`. claw-rsi's own runtime path uses openclaw's zod 4.6.7; claw-cog is an optional family dependency. Re-check when claw-cog publishes a zod-4 build. |
| Bundled npm moderates (`@npmcli/*`, `cacache`, `glob`, `minimatch`, `npm`, `npm-packlist`, `ignore-walk`, `tuf-js`, `@tufjs/models`, `ip-address`, `openclaw`) | moderate | root and plugin `node_modules/npm/**` | Same bundled npm CLI tree; not reachable from the plugin's request path. `overrides` cover the non-bundled copies where possible. |

## Verification

- Plugin tool registration tests: 97 files / 918 passed, 1 skipped.
- Root build builds the nested plugin (`npm run build` → `tsc && npm --prefix claw_rsi_plugin run build`).
- ESM smoke: `import("./claw_rsi_plugin/dist/index.js")` returns the plugin definition.
- Fresh-install check: remove `node_modules` + lockfile link entries are absent; `npm ci` + `npm run build` produces `claw_rsi_plugin/dist/index.js`.

Review date: 2026-12-31 (or when openclaw ships a newer bundled npm / claw-cog ships zod 4).
