/**
 * claw-rsi v5.7.0 — 版本一致性断言（protocol v4.3.1）。
 * 机器事实源：四个 manifest 互等 + 两个 lock 与各自 manifest 互等。任一位漂移 → 本测试红。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

function readJson(relPath: string): any {
  return JSON.parse(readFileSync(new URL(relPath, import.meta.url), "utf8"));
}

describe("version consistency (four manifests + two locks)", () => {
  const rootPkg = readJson("../package.json");
  const rootPlugin = readJson("../openclaw.plugin.json");
  const rootLock = readJson("../package-lock.json");
  const subPkg = readJson("../claw_rsi_plugin/package.json");
  const subPlugin = readJson("../claw_rsi_plugin/openclaw.plugin.json");
  const subLock = readJson("../claw_rsi_plugin/package-lock.json");

  it("four manifests in lockstep (root pkg / root manifest / plugin pkg / plugin manifest)", () => {
    // Semver, allowing prerelease/build (v6 introduced the beta/rc sequence; before that
    // only stable X.Y.Z was ever used, so the original regex never had to cover this).
    // The invariant that matters is lockstep across the four manifests below.
    expect(rootPkg.version).toMatch(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/);
    expect(rootPlugin.version).toBe(rootPkg.version);
    expect(subPkg.version).toBe(rootPkg.version);
    expect(subPlugin.version).toBe(rootPkg.version);
  });

  it("root lock matches root package.json (top-level + packages[''])", () => {
    expect(rootLock.version).toBe(rootPkg.version);
    expect(rootLock.packages[""].version).toBe(rootPkg.version);
  });

  it("plugin lock matches plugin package.json (top-level + packages[''])", () => {
    expect(subLock.version).toBe(subPkg.version);
    expect(subLock.packages[""].version).toBe(subPkg.version);
  });

  it("accepts the v6 prerelease sequence while rejecting non-semver", () => {
    const semver = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
    // the sequence v6 actually uses, plus plain stable
    for (const v of [
      "6.0.0-beta.1",
      "6.0.0-beta.2",
      "6.0.0-beta.3",
      "6.0.0-rc.1",
      "6.0.0-rc.2",
      "6.0.0-rc.3",
      "6.0.0",
      "5.8.1",
    ]) {
      expect(v).toMatch(semver);
    }
    for (const bad of ["6.0", "v6.0.0", "6.0.0.1", "", "beta"]) {
      expect(bad).not.toMatch(semver);
    }
  });
});

describe("dependency floor: claw-mem >= 7.11.0 (card-attempt SIM triplet)", () => {
  // v6.13.0 shipped a tree whose package-lock pinned claw-mem 7.10.1 while the
  // feature needs recordCardAttempt/backfillCardAttempt/getCardAttemptStats
  // (claw-mem v7.11+). CI runs `npm ci`, which installs strictly from the lock,
  // so the three contract-lock tests failed there while local acceptance
  // (claw-mem 7.12.0 in that tree, never synced to the lock) passed.
  // This assertion makes that divergence fail at test time, not after a release.
  const MIN_MAJOR = 7;
  const MIN_MINOR = 11;

  function parseSemver(v: string): [number, number, number] {
    const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v);
    if (!m) throw new Error(`unparsable version: ${v}`);
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  }

  function atLeast(v: string, major: number, minor: number): boolean {
    const [a, b] = parseSemver(v);
    return a > major || (a === major && b >= minor);
  }

  it("package-lock pins claw-mem at >= 7.11.0", () => {
    const lock = readJson("../package-lock.json");
    const entry = lock.packages?.["node_modules/claw-mem"];
    expect(entry, "claw-mem missing from package-lock").toBeTruthy();
    expect(
      atLeast(entry.version, MIN_MAJOR, MIN_MINOR),
      `package-lock pins claw-mem ${entry.version}; v6.13+ requires >= ${MIN_MAJOR}.${MIN_MINOR}.0 ` +
        `(card-attempt APIs). Run \`npm install @opensourceclaw/claw-mem@^${MIN_MAJOR}.${MIN_MINOR}.0\` and commit the lock.`,
    ).toBe(true);
  });

  it("claw-mem resolved URL matches the locked version", () => {
    const lock = readJson("../package-lock.json");
    const entry = lock.packages?.["node_modules/claw-mem"];
    expect(String(entry.resolved)).toContain(`/claw-mem/${entry.version}/`);
  });
});
