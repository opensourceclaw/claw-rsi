/**
 * S3 T-BANK — time-stamped task bank v1.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { JsonTaskBank, TASK_BANK_RELPATH } from "../src/environment/task-bank.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "s3-bank-"));
}

function seed(root: string) {
  const bank = new JsonTaskBank({ root, now: () => 1_000 });
  bank.add({
    taskId: "t1",
    input: { prompt: "a" },
    admittedAt: 10,
    difficulty: 0.4,
    regime: { id: "coding/typescript", source: "declared" },
    reveal: { at: 100, basis: "test-result-committed" },
    origin: { source: "test", ref: "r1" },
  });
  bank.add({
    taskId: "t2",
    input: { prompt: "b" },
    admittedAt: 20,
    difficulty: 0.7,
    regime: { id: "coding/python", source: "derived", confidence: 0.9 },
    reveal: { at: 200, basis: "market-resolved" },
    origin: { source: "test", ref: "r2" },
  });
  bank.add({
    taskId: "t3",
    input: { prompt: "c" },
    admittedAt: 30,
    regime: null,
    reveal: null,
    origin: { source: "test", ref: "r3" },
  });
  return bank;
}

describe("S3 — task bank", () => {
  it("admits tasks with timestamps, difficulty, regime and reveal; reloads across processes", async () => {
    const root = tmp();
    seed(root);

    const reloaded = new JsonTaskBank({ root });
    const all = reloaded.getAll();
    expect(all).toHaveLength(3);
    expect(all[0]).toMatchObject({
      taskId: "t1",
      admittedAt: 10,
      difficulty: 0.4,
      regime: { id: "coding/typescript", source: "declared" },
      reveal: { at: 100, basis: "test-result-committed" },
    });
    // Cold start: no baseline ⇒ no difficulty key (never fabricated).
    expect("difficulty" in all[2]).toBe(false);

    const tasks = await reloaded.nextTasks({ limit: 10 });
    expect(tasks.map((task) => task.taskId)).toEqual(["t1", "t2", "t3"]);
    expect(tasks[0].origin).toEqual({ source: "test", ref: "r1" });

    fs.rmSync(root, { recursive: true, force: true });
  });

  it("applies the temporal-reveal gate and regime filter", async () => {
    const root = tmp();
    const bank = seed(root);

    // notBefore excludes future reveals AND tasks without a reveal stamp.
    expect((await bank.nextTasks({ limit: 10, notBefore: 150 })).map((t) => t.taskId)).toEqual([
      "t1",
    ]);
    expect(
      (await bank.nextTasks({ limit: 10, regime: "coding/python" })).map((t) => t.taskId),
    ).toEqual(["t2"]);
    expect(
      await bank.nextTasks({ limit: 10, notBefore: 150, regime: "coding/python" }),
    ).toEqual([]);
    expect((await bank.nextTasks({ limit: 2 })).map((t) => t.taskId)).toEqual(["t1", "t2"]);

    fs.rmSync(root, { recursive: true, force: true });
  });

  it("rejects duplicate task ids and permission-bearing inputs", () => {
    const root = tmp();
    const bank = new JsonTaskBank({ root });
    const base = {
      input: { prompt: "x" },
      origin: { source: "test", ref: "r" },
    };
    bank.add({ taskId: "dup", ...base });
    expect(() => bank.add({ taskId: "dup", ...base })).toThrow(/already admitted/);
    expect(() =>
      bank.add({
        taskId: "bad",
        input: { permissions: ["deploy"] },
        origin: { source: "test", ref: "r" },
      }),
    ).toThrow(/forbidden permission key/);
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("writes atomically (no temp leftovers) and uses the documented path", () => {
    const root = tmp();
    const bank = seed(root);
    expect(bank.getAll()).toHaveLength(3);
    const store = path.join(root, TASK_BANK_RELPATH);
    expect(fs.existsSync(store)).toBe(true);
    expect(
      fs.readdirSync(path.dirname(store)).filter((name) => name.includes(".tmp-")),
    ).toEqual([]);
    fs.rmSync(root, { recursive: true, force: true });
  });
});
