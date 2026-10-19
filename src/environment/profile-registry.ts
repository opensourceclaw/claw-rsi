/**
 * claw-rsi S4-M3 — content-addressed harness profile registry (ruling 3).
 *
 * Layout (the ONLY source of truth):
 *   <root>/.devclaw/harness-profiles/<profileId>/<version>/<contentHash>/profile.json
 *                                                              /summary.json
 *
 * Immutability: a `profileId@version` is registered at most once; a different
 * version may coexist under the same id. `list()` reads summary.json only — it
 * never loads a profile body.
 *
 * ADR note: a git-branch mirror may be added later as an OPTIONAL READ-ONLY
 * mirror. There is deliberately NO dual write — two sources of truth drift.
 */

import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type { HarnessProfile, ProfileRegistry, ProfileSummary } from "./types.js";

export const HARNESS_PROFILES_RELPATH = path.join(".devclaw", "harness-profiles");
const TOKEN_RE = /^[A-Za-z0-9._-]+$/;

export interface ContentAddressedRegistryOptions {
  /** Workspace root; defaults to cwd. */
  readonly root?: string;
}

export function harnessProfilesRoot(root: string = process.cwd()): string {
  return path.join(root, HARNESS_PROFILES_RELPATH);
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * Deterministic content hash over the behavioural surfaces + routing tags.
 * Provenance metadata (originRuns/evidenceRefs/createdAt) is NOT identity.
 */
export function computeProfileHash(
  profile: Pick<HarnessProfile, "profileId" | "version" | "surfaces" | "regimeTags">,
): string {
  const content = {
    profileId: profile.profileId,
    version: profile.version,
    regimeTags: [...(profile.regimeTags ?? [])].sort(),
    surfaces: profile.surfaces,
  };
  return `sha256:${createHash("sha256").update(canonicalJson(content)).digest("hex")}`;
}

function hashDirName(contentHash: string): string {
  return contentHash.replace(/:/g, "-");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function writeAtomic(file: string, text: string): void {
  const dir = path.dirname(file);
  const tmp = path.join(
    dir,
    `.${path.basename(file)}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  try {
    fs.writeFileSync(tmp, text, "utf-8");
    fs.renameSync(tmp, file);
  } catch (err) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {
      // best-effort
    }
    throw err;
  }
}

export class ContentAddressedProfileRegistry implements ProfileRegistry {
  private readonly root: string;

  constructor(opts: ContentAddressedRegistryOptions = {}) {
    this.root = harnessProfilesRoot(opts.root ?? process.cwd());
  }

  register(profile: HarnessProfile): void {
    if (!TOKEN_RE.test(profile.profileId) || !TOKEN_RE.test(profile.version)) {
      throw new RangeError(
        `profileId/version must match ${TOKEN_RE}: ${profile.profileId}@${profile.version}`,
      );
    }
    const computed = computeProfileHash(profile);
    if (profile.contentHash !== computed) {
      throw new RangeError(
        `contentHash does not match profile content (declared ${profile.contentHash}, computed ${computed})`,
      );
    }

    const versionDir = path.join(this.root, profile.profileId, profile.version);
    if (fs.existsSync(versionDir)) {
      throw new RangeError(
        `harness profile already registered (immutable): ${profile.profileId}@${profile.version}`,
      );
    }

    const hashDir = path.join(versionDir, hashDirName(computed));
    try {
      fs.mkdirSync(hashDir, { recursive: true });
      writeAtomic(path.join(hashDir, "profile.json"), `${JSON.stringify(profile, null, 2)}\n`);
      const summary = {
        profileId: profile.profileId,
        version: profile.version,
        profileRef: `${profile.profileId}@${profile.version}`,
        contentHash: computed,
        regimeTags: [...(profile.regimeTags ?? [])],
      };
      writeAtomic(path.join(hashDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
    } catch (err) {
      // Never leave a half-registered version behind.
      try {
        fs.rmSync(versionDir, { recursive: true, force: true });
      } catch {
        // best-effort
      }
      throw err;
    }
  }

  get(profileId: string, version: string): HarnessProfile | null {
    if (!TOKEN_RE.test(profileId) || !TOKEN_RE.test(version)) return null;
    const versionDir = path.join(this.root, profileId, version);
    let hashDirs: string[];
    try {
      hashDirs = fs
        .readdirSync(versionDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    } catch {
      return null;
    }
    // A registered version has exactly one content hash. Anything else is a
    // corrupted store — fail closed rather than guess.
    if (hashDirs.length !== 1) return null;

    try {
      const parsed: unknown = JSON.parse(
        fs.readFileSync(path.join(versionDir, hashDirs[0], "profile.json"), "utf-8"),
      );
      if (!isRecord(parsed)) return null;
      if (parsed.profileId !== profileId || parsed.version !== version) return null;
      if (typeof parsed.contentHash !== "string") return null;
      return parsed as unknown as HarnessProfile;
    } catch {
      return null;
    }
  }

  /** Summary-only listing: reads summary.json, never a profile body. */
  list(): ReadonlyArray<ProfileSummary> {
    const summaries: ProfileSummary[] = [];
    let profileDirs: fs.Dirent[];
    try {
      profileDirs = fs.readdirSync(this.root, { withFileTypes: true }).filter((e) => e.isDirectory());
    } catch {
      return [];
    }

    for (const profileDir of profileDirs) {
      const profilePath = path.join(this.root, profileDir.name);
      let versionDirs: fs.Dirent[];
      try {
        versionDirs = fs
          .readdirSync(profilePath, { withFileTypes: true })
          .filter((e) => e.isDirectory());
      } catch {
        continue;
      }
      for (const versionDir of versionDirs) {
        let hashDirs: fs.Dirent[];
        try {
          hashDirs = fs
            .readdirSync(path.join(profilePath, versionDir.name), { withFileTypes: true })
            .filter((e) => e.isDirectory());
        } catch {
          continue;
        }
        for (const hashDir of hashDirs) {
          try {
            const parsed: unknown = JSON.parse(
              fs.readFileSync(
                path.join(profilePath, versionDir.name, hashDir.name, "summary.json"),
                "utf-8",
              ),
            );
            if (!isRecord(parsed)) continue;
            if (typeof parsed.profileRef !== "string" || typeof parsed.contentHash !== "string") {
              continue;
            }
            const regimeTags = Array.isArray(parsed.regimeTags)
              ? parsed.regimeTags.filter((tag): tag is string => typeof tag === "string")
              : [];
            summaries.push({
              profileRef: parsed.profileRef,
              contentHash: parsed.contentHash,
              regimeTags,
            });
          } catch {
            // tolerate a corrupt summary entry; never throw on list
          }
        }
      }
    }

    return summaries.sort((a, b) => a.profileRef.localeCompare(b.profileRef));
  }
}
