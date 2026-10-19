/**
 * S4-M3 — content-addressed profile registry (ruling 3).
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  ContentAddressedProfileRegistry,
  HARNESS_PROFILES_RELPATH,
  computeProfileHash,
  harnessProfilesRoot,
} from "../src/environment/profile-registry.js";
import type { HarnessProfile } from "../src/environment/types.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "m3-registry-"));
}

const baseProfile = (over: Partial<HarnessProfile> = {}): HarnessProfile => {
  const content = {
    profileId: "default",
    version: "1.0.0",
    regimeTags: ["coding/typescript"],
    surfaces: {
      contract: { directives: [{ id: "c1", text: "contract", origin: "run-1" }] },
      skill: { skills: [{ cardId: "card-1", version: "1", applicability: "ts" }] },
      action: { validators: [{ id: "v1", schemaRef: "tool:schema", policy: "block" as const }] },
      trajectory: { monitors: [{ id: "m1", detector: "budget" as const, budget: 48 }] },
    },
    ...over,
  };
  return { ...content, contentHash: computeProfileHash(content) };
};

describe("S4-M3 — content-addressed registry", () => {
  it("registers, gets, and lays out the content-addressed directory", () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    const profile = baseProfile();
    registry.register(profile);

    expect(registry.get("default", "1.0.0")).toEqual(profile);

    const versionDir = path.join(harnessProfilesRoot(root), "default", "1.0.0");
    const hashDirs = fs.readdirSync(versionDir);
    expect(hashDirs).toHaveLength(1);
    expect(hashDirs[0]).toBe(profile.contentHash.replace(":", "-"));
    expect(fs.existsSync(path.join(versionDir, hashDirs[0], "profile.json"))).toBe(true);
    expect(fs.existsSync(path.join(versionDir, hashDirs[0], "summary.json"))).toBe(true);

    fs.rmSync(root, { recursive: true, force: true });
  });

  it("list() reads summaries only — a removed profile body does not break it", () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    const profile = baseProfile();
    registry.register(profile);

    const versionDir = path.join(harnessProfilesRoot(root), "default", "1.0.0");
    const hashDir = path.join(versionDir, fs.readdirSync(versionDir)[0]);
    fs.rmSync(path.join(hashDir, "profile.json"));

    expect(registry.get("default", "1.0.0")).toBeNull();
    expect(registry.list()).toEqual([
      {
        profileRef: "default@1.0.0",
        contentHash: profile.contentHash,
        regimeTags: ["coding/typescript"],
      },
    ]);

    fs.rmSync(root, { recursive: true, force: true });
  });

  it("is immutable per profileId@version and allows a second version", () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    registry.register(baseProfile());

    expect(() => registry.register(baseProfile())).toThrow(/already registered/);

    const changed = baseProfile({
      surfaces: {
        contract: { directives: [{ id: "c2", text: "changed", origin: "run-2" }] },
        skill: { skills: [] },
        action: { validators: [] },
        trajectory: { monitors: [] },
      },
    });
    expect(() => registry.register(changed)).toThrow(/already registered/);

    const v2 = baseProfile({ version: "2.0.0" });
    registry.register(v2);
    expect(registry.list().map((summary) => summary.profileRef)).toEqual([
      "default@1.0.0",
      "default@2.0.0",
    ]);

    fs.rmSync(root, { recursive: true, force: true });
  });

  it("rejects a contentHash that does not match the profile content", () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    const profile = { ...baseProfile(), contentHash: `sha256:${"0".repeat(64)}` };
    expect(() => registry.register(profile)).toThrow(/does not match/);
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("hash is deterministic and content-sensitive", () => {
    const a = baseProfile();
    const b = baseProfile();
    expect(computeProfileHash(a)).toBe(computeProfileHash(b));

    const changed = baseProfile({ regimeTags: ["coding/python"] });
    expect(computeProfileHash(changed)).not.toBe(computeProfileHash(a));
  });

  it("rejects unsafe path tokens", () => {
    const root = tmp();
    const registry = new ContentAddressedProfileRegistry({ root });
    expect(() => registry.register(baseProfile({ profileId: "../escape" }))).toThrow(
      /must match/,
    );
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("uses the documented relative root", () => {
    expect(harnessProfilesRoot("/tmp/ws")).toBe(path.join("/tmp/ws", HARNESS_PROFILES_RELPATH));
  });
});
