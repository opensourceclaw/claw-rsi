/**
 * S4 — three-tier environment profiles (local / container / actions-runner).
 *
 * Profiles are content-addressed routing identities: their surfaces are empty
 * (the environment implementation owns capabilities); the regime tags are the
 * explicit tier selectors. Default routing is LOCAL; callers select another
 * tier by setting the task regime to `environment/<kind>` (see
 * `environmentTaskRegime`). Derived low-confidence labels fall back to local
 * (RegimeTagRouter ruling 4).
 */

import { computeProfileHash } from "./profile-registry.js";
import { RegimeTagRouter } from "./profile-router.js";
import type { HarnessProfile, ProfileRegistry, RegimeLabel } from "./types.js";

export type EnvironmentProfileKind = "local" | "container" | "actions-runner";

export const ENVIRONMENT_PROFILE_VERSION = "1.0.0";

export const ENVIRONMENT_PROFILE_IDS: Record<EnvironmentProfileKind, string> = {
  local: "local",
  container: "container",
  "actions-runner": "actions-runner",
};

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
        contract: { directives: [] },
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
