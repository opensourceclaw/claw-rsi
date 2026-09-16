## Release Highlights

**Peer-dependency metadata fix — no code changes.**

claw-rsi `5.8.0` declared `neoclaw` as an optional peer dependency
(`peerDependenciesMeta.neoclaw.optional = true`). The published tarball carried that field, but the
packument served to consumers drops `peerDependenciesMeta` entirely. The requirement was therefore
resolved as a *required* peer: `neoclaw >=6.20.0` cannot be satisfied by any publicly resolvable
version, so npm silently dropped `@opensourceclaw/claw-rsi` together with its dependency closure
`{claw-cog, claw-ctx, claw-gov, claw-mem}` from the install tree.

`5.8.1` removes the `neoclaw` entry from `peerDependencies`, along with the now-empty
`peerDependenciesMeta` block. No source, test, or runtime behaviour changes.

### Why removal instead of an optional marker

`neoclaw` is a *runtime-probed* integration in claw-rsi, not a load-time dependency.
`src/ext_collectors.ts` probes it through `checkModuleAvailable(name)` (`try { require(name) } catch`),
and `createNeoclawCollectors()` degrades gracefully when the module is absent. Declaring a probe-only
integration as a peer dependency was a semantic misuse; removing it makes the tarball and the
packument agree, so consumer resolution no longer depends on whether the registry preserves
`peerDependenciesMeta`.

The remaining peer dependencies (`@earendil-works/pi-agent-core`, `openclaw`) are unchanged.

### Verification

- Full test suite green (`36` test files / `369` tests) and `tsc --noEmit` clean.
- The published `5.8.1` packument no longer lists `neoclaw` under `peerDependencies`.
- A clean-room install of `@opensourceclaw/claw-rsi@5.8.1` without `legacy-peer-deps` materialises the
  package plus its dependency closure `{claw-cog, claw-ctx, claw-gov, claw-mem}`.
- `5.8.0` is not unpublished; consumers pinned to it are unaffected.
