import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  validatePayload,
  loadPayload,
  loadPayloadsFromDir,
  isSafeRelativePath,
} from "../../src/sandbox/payload.js";

const VALID = {
  proposalId: "f4cced9cc0a0",
  targetModule: "test",
  files: [{ path: "tests/sec_collectors.test.ts", content: "// test\n" }],
  declaredMetric: "coverageLinesPct",
  authoredBy: "human:peter",
};

describe("sandbox/payload — fail-closed validation", () => {
  it("accepts a well-formed payload", () => {
    const v = validatePayload(VALID);
    expect(v.ok).toBe(true);
    expect(v.payload?.proposalId).toBe("f4cced9cc0a0");
    expect(v.payload?.files[0].path).toBe("tests/sec_collectors.test.ts");
  });

  it("rejects a non-object", () => {
    expect(validatePayload(null).ok).toBe(false);
    expect(validatePayload("x").ok).toBe(false);
    expect(validatePayload([1, 2]).ok).toBe(false);
  });

  it("rejects missing/empty proposalId", () => {
    expect(validatePayload({ ...VALID, proposalId: "" }).ok).toBe(false);
    expect(validatePayload({ ...VALID, proposalId: 7 }).ok).toBe(false);
  });

  it("rejects an unknown targetModule", () => {
    expect(validatePayload({ ...VALID, targetModule: "frontend" }).ok).toBe(false);
  });

  it("rejects missing authoredBy", () => {
    expect(validatePayload({ ...VALID, authoredBy: "" }).ok).toBe(false);
  });

  it("rejects empty files", () => {
    expect(validatePayload({ ...VALID, files: [] }).ok).toBe(false);
  });

  it("rejects path traversal (`..`) and absolute paths (fail-closed)", () => {
    expect(validatePayload({ ...VALID, files: [{ path: "../escape.ts", content: "x" }] }).ok).toBe(false);
    expect(validatePayload({ ...VALID, files: [{ path: "a/../../b.ts", content: "x" }] }).ok).toBe(false);
    expect(validatePayload({ ...VALID, files: [{ path: "/etc/passwd", content: "x" }] }).ok).toBe(false);
  });

  it("rejects non-string content", () => {
    expect(validatePayload({ ...VALID, files: [{ path: "a.ts", content: 5 }] }).ok).toBe(false);
  });

  it("isSafeRelativePath gates escapes", () => {
    expect(isSafeRelativePath("tests/a.test.ts")).toBe(true);
    expect(isSafeRelativePath("./tests/a.test.ts")).toBe(true);
    expect(isSafeRelativePath("../a.ts")).toBe(false);
    expect(isSafeRelativePath("/abs/a.ts")).toBe(false);
    expect(isSafeRelativePath("")).toBe(false);
  });
});

describe("sandbox/payload — loading", () => {
  it("returns fail-closed for an absent file", () => {
    const v = loadPayload("/nonexistent/payload.json");
    expect(v.ok).toBe(false);
    expect(v.error).toMatch(/unreadable/);
  });

  it("returns fail-closed for malformed JSON", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "payload-"));
    const f = path.join(dir, "bad.json");
    fs.writeFileSync(f, "{ not json");
    const v = loadPayload(f);
    expect(v.ok).toBe(false);
    expect(v.error).toMatch(/not JSON/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("loadPayloadsFromDir surfaces defective files without throwing", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "payload-"));
    fs.writeFileSync(path.join(dir, "a.json"), JSON.stringify(VALID));
    fs.writeFileSync(path.join(dir, "b.json"), JSON.stringify({ ...VALID, files: [{ path: "../x", content: "" }] }));
    fs.writeFileSync(path.join(dir, "ignore.txt"), "not json");
    const results = loadPayloadsFromDir(dir);
    expect(results).toHaveLength(2); // only *.json, sorted by name
    expect(results[0].ok).toBe(true);
    expect(results[1].ok).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("loadPayloadsFromDir returns [] for an absent directory", () => {
    expect(loadPayloadsFromDir("/nonexistent/dir")).toEqual([]);
  });
});
