/**
 * S4 — environment profiles + routing (local / container / actions-runner / macmini-m6).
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

describe("S4 — environment profiles (four tiers)", () => {
  it("creates and registers local/container/actions-runner/macmini-m6 profiles", () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    const profiles = createEnvironmentProfiles(1_000);
    expect(profiles.map((profile) => profile.profileId)).toEqual([
      "local",
      "container",
      "actions-runner",
      "macmini-m6",
    ]);
    expect(profiles.map((profile) => profile.regimeTags?.[0])).toEqual([
      "environment/local",
      "environment/container",
      "environment/actions-runner",
      "environment/macmini-m6",
    ]);
    registerEnvironmentProfiles(registry, profiles);
    expect(registry.list().map((summary) => summary.profileRef)).toEqual([
      "actions-runner@1.0.0",
      "container@1.0.0",
      "local@1.0.0",
      "macmini-m6@1.0.0",
    ]);
    expect(registry.get("actions-runner", ENVIRONMENT_PROFILE_VERSION)).not.toBeNull();
    expect(registry.get("macmini-m6", ENVIRONMENT_PROFILE_VERSION)).not.toBeNull();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("macmini-m6 carries declared arch facts and its own contentHash (C1 fingerprint)", () => {
    const profiles = createEnvironmentProfiles(1_000);
    const mac = profiles.find((p) => p.profileId === "macmini-m6")!;
    const local = profiles.find((p) => p.profileId === "local")!;
    // declared deterministic environment facts (not live os reads)
    expect(mac.surfaces.contract.directives).toEqual([
      { id: "arch", text: "arm64", origin: "c1:declared-environment-fact" },
      { id: "platform", text: "darwin", origin: "c1:declared-environment-fact" },
      { id: "device-class", text: "mac-mini", origin: "c1:declared-environment-fact" },
    ]);
    // local untouched: empty surfaces, no regression; fingerprint not copied
    expect(local.surfaces.contract.directives).toEqual([]);
    expect(mac.contentHash).not.toBe(local.contentHash);
    expect(environmentProfileRef("macmini-m6")).toBe("macmini-m6@1.0.0");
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
    expect(await router.route(task(environmentRegime("macmini-m6")), registry.list())).toBe(
      environmentProfileRef("macmini-m6"),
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
