/**
 * S4 — environment profiles (local / container / actions-runner / macmini-m6).
 *
 * Profiles are content-addressed routing identities: their surfaces are empty
 * (the environment implementation owns capabilities); the regime tags are the
 * explicit tier selectors. Default routing is LOCAL; callers select another
 * tier by setting the task regime to `environment/<kind>` (see
 * `environmentTaskRegime`). Exception: `macmini-m6` carries deterministic
 * environment-fact directives in its contract surface — declared constants
 * (NOT live `os` reads, so profile creation is machine-independent and
 * testable; the live machine match is proven separately by probe-suite).
 * Derived low-confidence labels fall back to local (RegimeTagRouter ruling 4).
 */

import { computeProfileHash } from "./profile-registry.js";
import { RegimeTagRouter } from "./profile-router.js";
import type { HarnessProfile, ProfileRegistry, RegimeLabel } from "./types.js";

export type EnvironmentProfileKind = "local" | "container" | "actions-runner" | "macmini-m6";

export const ENVIRONMENT_PROFILE_VERSION = "1.0.0";

export const ENVIRONMENT_PROFILE_IDS: Record<EnvironmentProfileKind, string> = {
  local: "local",
  container: "container",
  "actions-runner": "actions-runner",
  "macmini-m6": "macmini-m6",
};

/**
 * Deterministic, declared environment facts for the Mac mini M6 tier (C1).
 * These live in `surfaces.contract.directives` because `computeProfileHash`
 * treats surfaces as identity (provenance is not identity). They are NOT read
 * from the live machine — the probe record is the runtime evidence that the
 * actual host matches; the profile is the routing identity.
 */
const MACMINI_M6_FACTS: ReadonlyArray<{ id: string; text: string; origin: string }> = [
  { id: "arch", text: "arm64", origin: "c1:declared-environment-fact" },
  { id: "platform", text: "darwin", origin: "c1:declared-environment-fact" },
  { id: "device-class", text: "mac-mini", origin: "c1:declared-environment-fact" },
];

export function environmentRegime(kind: EnvironmentProfileKind): string {
  return `environment/${kind}`;
}

/** Explicit task regime that selects a tier (declared source, no confidence). */
export function environmentTaskRegime(kind: EnvironmentProfileKind): RegimeLabel {
  return { id: environmentRegime(kind), source: "declared" };
}

export function environmentProfileRef(kind: EnvironmentProfileKind): string {
  return `${ENVIRONMENT_PROFILE_IDS[kind]}@${ENVIRONMENT_PROFILE_VERSION}`;
}

export function createEnvironmentProfiles(now: number = Date.now()): HarnessProfile[] {
  return (Object.keys(ENVIRONMENT_PROFILE_IDS) as EnvironmentProfileKind[]).map((kind) => {
    const base = {
      profileId: ENVIRONMENT_PROFILE_IDS[kind],
      version: ENVIRONMENT_PROFILE_VERSION,
      regimeTags: [environmentRegime(kind)],
      surfaces: {
        contract: {
          directives: kind === "macmini-m6" ? [...MACMINI_M6_FACTS] : [],
        },
        skill: { skills: [] },
        action: { validators: [] },
        trajectory: { monitors: [] },
      },
      provenance: { originRuns: [], evidenceRefs: [], createdAt: now },
    };
    return { ...base, contentHash: computeProfileHash(base) };
  });
}

export function registerEnvironmentProfiles(
  registry: ProfileRegistry,
  profiles: ReadonlyArray<HarnessProfile> = createEnvironmentProfiles(),
): void {
  for (const profile of profiles) registry.register(profile);
}

/** Deterministic router: declared tier regime, default LOCAL. */
export function createEnvironmentRouter(
  defaultKind: EnvironmentProfileKind = "local",
): RegimeTagRouter {
  return new RegimeTagRouter({ defaultProfileRef: environmentProfileRef(defaultKind) });
}
