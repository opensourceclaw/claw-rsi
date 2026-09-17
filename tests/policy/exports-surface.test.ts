/**
 * claw-rsi v6.0.0-rc.1 — package surface guards (task §3-7 and §3-10).
 * G-3: internal surfaces (AB_PREREGISTRATION / ReflectRecord / src/policy/*)
 * are NOT exported — the `exports` map stays "." / "./pi". No CLI/bin is added.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

function readJson(relPath: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(relPath, import.meta.url), "utf8")) as Record<string, unknown>;
}

describe("G-3 — exports surface unchanged", () => {
  it("package exports are exactly '.' and './pi'", () => {
    const pkg = readJson("../../package.json");
    expect(pkg.exports).toEqual({
      ".": "./dist/index.js",
      "./pi": "./pi_plugin/index.ts",
    });
  });

  it("no bin entry was added by rc.1 (pre-existing 'rsi' bin only)", () => {
    const pkg = readJson("../../package.json");
    expect(Object.keys(pkg.bin as Record<string, string>)).toEqual(["rsi"]);
  });
});
