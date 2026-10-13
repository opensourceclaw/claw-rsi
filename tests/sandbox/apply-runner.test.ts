import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  createWorktree,
  applyPayload,
  teardownWorktree,
  withWorktree,
  type CommandRunner,
} from "../../src/sandbox/apply-runner.js";
import type { CandidatePayload } from "../../src/sandbox/payload.js";

function tmpRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "repo-"));
  return dir;
}

/** Stub git: `worktree add <dir>` materializes the directory; everything is recorded. */
function stubGit(calls: string[][]): CommandRunner {
  return (file, args) => {
    calls.push([file, ...args]);
    if (args[0] === "worktree" && args[1] === "add") {
      fs.mkdirSync(args[2], { recursive: true });
    }
    return "";
  };
}

const PAYLOAD: CandidatePayload = {
  proposalId: "p1",
  targetModule: "test",
  files: [{ path: "tests/a.test.ts", content: "// x\n" }],
  declaredMetric: "coverageLinesPct",
  authoredBy: "human:peter",
};

describe("sandbox/apply-runner — worktree lifecycle", () => {
  it("creates a detached worktree (prune then add --detach)", () => {
    const repo = tmpRepo();
    const calls: string[][] = [];
    const handle = createWorktree({ repoRoot: repo, runId: "r1", baseSha: "3d8fac1", run: stubGit(calls) });
    expect(calls[0]).toEqual(["git", "worktree", "prune"]);
    expect(calls[1]).toEqual(["git", "worktree", "add", handle.dir, "--detach", "3d8fac1"]);
    expect(handle.dir).toBe(path.join(repo, ".tmp", "rsi-measure-r1"));
    fs.rmSync(repo, { recursive: true, force: true });
  });

  it("applies payload files (add/overwrite only)", () => {
    const repo = tmpRepo();
    const handle = createWorktree({ repoRoot: repo, runId: "r1", baseSha: "x", run: stubGit([]) });
    applyPayload(handle, PAYLOAD);
    expect(fs.readFileSync(path.join(handle.dir, "tests/a.test.ts"), "utf-8")).toBe("// x\n");
    fs.rmSync(repo, { recursive: true, force: true });
  });

  it("rejects a path that escapes the worktree (defence in depth)", () => {
    const repo = tmpRepo();
    const handle = createWorktree({ repoRoot: repo, runId: "r1", baseSha: "x", run: stubGit([]) });
    expect(() =>
      applyPayload(handle, { ...PAYLOAD, files: [{ path: "../escape.ts", content: "x" }] }),
    ).toThrow(/escapes worktree/);
    fs.rmSync(repo, { recursive: true, force: true });
  });

  it("tears down (remove --force + prune)", () => {
    const repo = tmpRepo();
    const calls: string[][] = [];
    const run = stubGit(calls);
    const handle = createWorktree({ repoRoot: repo, runId: "r1", baseSha: "x", run });
    calls.length = 0;
    teardownWorktree(handle, run);
    expect(calls[0]).toEqual(["git", "worktree", "remove", "--force", handle.dir]);
    expect(calls[1]).toEqual(["git", "worktree", "prune"]);
    fs.rmSync(repo, { recursive: true, force: true });
  });

  it("never throws on teardown failure (best-effort cleanup)", () => {
    const repo = tmpRepo();
    const handle = createWorktree({ repoRoot: repo, runId: "r1", baseSha: "x", run: stubGit([]) });
    const boom: CommandRunner = () => {
      throw new Error("git gone");
    };
    expect(() => teardownWorktree(handle, boom)).not.toThrow();
    fs.rmSync(repo, { recursive: true, force: true });
  });

  it("withWorktree tears down even when fn throws (no dangling worktree)", () => {
    const repo = tmpRepo();
    const calls: string[][] = [];
    const run = stubGit(calls);
    expect(() =>
      withWorktree({ repoRoot: repo, runId: "r1", baseSha: "x", run }, PAYLOAD, () => {
        throw new Error("measure blew up");
      }),
    ).toThrow("measure blew up");
    expect(calls.some((c) => c[2] === "remove")).toBe(true);
    expect(calls.some((c) => c[2] === "prune")).toBe(true);
    fs.rmSync(repo, { recursive: true, force: true });
  });
});
