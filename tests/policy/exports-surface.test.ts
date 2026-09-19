/**
 * claw-rsi — package surface guards (rc.1 task §3-7/§3-10; rc.3 task step 3).
 * G-3: internal surfaces (AB_PREREGISTRATION / ReflectRecord / src/policy/*)
 * are NOT exported — the `exports` map stays "." only. No CLI/bin is added.
 *
 * v6.0.0-rc.3 update (design §3, review-approved non-weakening): the `"./pi"`
 * entry was REMOVED — it pointed at `./pi_plugin/index.ts`, a path that is
 * neither shipped (absent from `files`) nor buildable as shipped, so it was
 * structurally broken (ERR_MODULE_NOT_FOUND) for two rc versions and had zero
 * consumers family-wide (grep-verified). This guard previously locked the
 * broken shape; it now locks the corrected surface. The `pi_plugin/` source
 * file itself is retained.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

function readJson(relPath: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(relPath, import.meta.url), "utf8")) as Record<string, unknown>;
}

describe("G-3 — exports surface (rc.3: ./pi defect removed)", () => {
  it("package exports are exactly '.'", () => {
    const pkg = readJson("../../package.json");
    expect(pkg.exports).toEqual({
      ".": "./dist/index.js",
    });
  });

  it("no bin entry was added by rc.1 (pre-existing 'rsi' bin only)", () => {
    const pkg = readJson("../../package.json");
    expect(Object.keys(pkg.bin as Record<string, string>)).toEqual(["rsi"]);
  });
});
