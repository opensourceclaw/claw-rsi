/**
 * claw-rsi v6.6.0 — Sandbox measure-loop: apply runner (design §4.1/§4.3).
 *
 * Owns the git-worktree lifecycle for ONE measurement: create (detached, no
 * branch) → apply the candidate payload's files → teardown. The main line is
 * never written: the worktree lives under `.tmp/` and is removed afterwards.
 *
 * Fail-closed: teardown runs in a `finally` and MUST be reached even when apply
 * or measurement throws — no dangling worktree (design §4.3). A leftover from a
 * crashed prior run is swept by `git worktree prune` on the next create.
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import type { CandidatePayload } from "./payload.js";

/** Injectable command runner (tests stub git; production uses execFileSync). */
export type CommandRunner = (file: string, args: string[], cwd: string) => string;

const defaultRunner: CommandRunner = (file, args, cwd) =>
  execFileSync(file, args, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] });

export interface WorktreeHandle {
  runId: string;
  baseSha: string;
  /** Absolute path to the worktree directory. */
  dir: string;
  /** Repo root the worktree belongs to. */
  repoRoot: string;
}

export interface ApplyRunnerOptions {
  /** Repo root (main worktree); `.tmp/` is created here. */
  repoRoot: string;
  runId: string;
  baseSha: string;
  /** Override the worktree directory (default `<repoRoot>/.tmp/rsi-measure-<runId>`). */
  dir?: string;
  run?: CommandRunner;
}

function worktreeDir(opts: ApplyRunnerOptions): string {
  return opts.dir ?? path.join(opts.repoRoot, ".tmp", `rsi-measure-${opts.runId}`);
}

/**
 * Create the detached worktree. Sweeps stale registrations first (prune) so a
 * crashed prior run cannot block a new one. Throws on git failure (fail-closed).
 */
export function createWorktree(opts: ApplyRunnerOptions): WorktreeHandle {
  const run = opts.run ?? defaultRunner;
  const dir = worktreeDir(opts);
  run("git", ["worktree", "prune"], opts.repoRoot);
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  run("git", ["worktree", "add", dir, "--detach", opts.baseSha], opts.repoRoot);
  return { runId: opts.runId, baseSha: opts.baseSha, dir, repoRoot: opts.repoRoot };
}

/**
 * Write the payload's files into the worktree. Add/overwrite only — no deletion
 * (E4 conservative default). Paths are re-checked against the worktree root as a
 * defence-in-depth measure (payload validation already rejected escapes).
 */
export function applyPayload(handle: WorktreeHandle, payload: CandidatePayload): void {
  const root = path.resolve(handle.dir);
  for (const file of payload.files) {
    const target = path.resolve(root, file.path);
    if (target !== root && !target.startsWith(root + path.sep)) {
      throw new Error(`payload path escapes worktree: ${file.path}`);
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file.content, "utf-8");
  }
}

/** Remove the worktree and prune the registration. Never throws (best-effort cleanup). */
export function teardownWorktree(handle: WorktreeHandle, run?: CommandRunner): void {
  const runner = run ?? defaultRunner;
  try {
    runner("git", ["worktree", "remove", "--force", handle.dir], handle.repoRoot);
  } catch {
    // best-effort: fall through to prune so a half-removed worktree is swept
  }
  try {
    runner("git", ["worktree", "prune"], handle.repoRoot);
  } catch {
    // never let cleanup throw — the loop records the outcome, not a cleanup error
  }
}

/**
 * Run `fn` inside a freshly created worktree; teardown is guaranteed via
 * `finally`. If creation itself fails, `fn` is not called and nothing is left
 * behind. The payload is applied before `fn` runs.
 */
export function withWorktree<T>(
  opts: ApplyRunnerOptions,
  payload: CandidatePayload,
  fn: (handle: WorktreeHandle) => T,
): T {
  const handle = createWorktree(opts);
  try {
    applyPayload(handle, payload);
    return fn(handle);
  } finally {
    teardownWorktree(handle, opts.run);
  }
}
