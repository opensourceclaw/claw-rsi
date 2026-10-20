/**
 * S4 — three-tier environment profiles + routing (local / container / actions-runner).
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { ContentAddressedProfileRegistry } from "../src/environment/profile-registry.js";
import {
  ENVIRONMENT_PROFILE_VERSION,
  createEnvironmentProfiles,
  createEnvironmentRouter,
  environmentProfileRef,
  environmentRegime,
  environmentTaskRegime,
  registerEnvironmentProfiles,
} from "../src/environment/environment-profiles.js";
import type { TaskEnvelope } from "../src/environment/types.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "env-profiles-"));
}

const task = (regimeId: string | null, source: "declared" | "derived" = "declared"): TaskEnvelope => ({
  taskId: "t1",
  input: {},
  regime: regimeId === null ? null : { id: regimeId, source, ...(source === "derived" ? { confidence: 0.95 } : {}) },
  reveal: null,
  origin: { source: "test", ref: "r1" },
});

describe("S4 — three-tier environment profiles", () => {
  it("creates and registers local/container/actions-runner profiles", () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    const profiles = createEnvironmentProfiles(1_000);
    expect(profiles.map((profile) => profile.profileId)).toEqual([
      "local",
      "container",
      "actions-runner",
    ]);
    expect(profiles.map((profile) => profile.regimeTags?.[0])).toEqual([
      "environment/local",
      "environment/container",
      "environment/actions-runner",
    ]);
    registerEnvironmentProfiles(registry, profiles);
    expect(registry.list().map((summary) => summary.profileRef)).toEqual([
      "actions-runner@1.0.0",
      "container@1.0.0",
      "local@1.0.0",
    ]);
    expect(registry.get("actions-runner", ENVIRONMENT_PROFILE_VERSION)).not.toBeNull();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("routes each declared tier and defaults to local", async () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    registerEnvironmentProfiles(registry, createEnvironmentProfiles(1_000));
    const router = createEnvironmentRouter();

    expect(await router.route(task(environmentRegime("local")), registry.list())).toBe(
      environmentProfileRef("local"),
    );
    expect(await router.route(task(environmentRegime("container")), registry.list())).toBe(
      environmentProfileRef("container"),
    );
    expect(await router.route(task(environmentRegime("actions-runner")), registry.list())).toBe(
      environmentProfileRef("actions-runner"),
    );
    expect(await router.route(task(null), registry.list())).toBe(environmentProfileRef("local"));
    expect(await router.route(task("environment/unknown"), registry.list())).toBe(
      environmentProfileRef("local"),
    );

    fs.rmSync(root, { recursive: true, force: true });
  });

  it("derived low confidence falls back to local; declared selection is explicit", async () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    registerEnvironmentProfiles(registry, createEnvironmentProfiles(1_000));
    const router = createEnvironmentRouter();
    const derived = task(environmentRegime("actions-runner"), "derived");
    // The helper uses confidence 0.95 (above the 0.8 threshold) → routes.
    expect(await router.route(derived, registry.list())).toBe(environmentProfileRef("actions-runner"));
    expect(
      await router.route(
        { ...derived, regime: { id: environmentRegime("actions-runner"), source: "derived", confidence: 0.5 } },
        registry.list(),
      ),
    ).toBe(environmentProfileRef("local"));
    expect(environmentTaskRegime("container")).toEqual({
      id: "environment/container",
      source: "declared",
    });
    fs.rmSync(root, { recursive: true, force: true });
  });
});
