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
    expect(rootPkg.version).toMatch(/^\d+\.\d+\.\d+$/);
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
});
