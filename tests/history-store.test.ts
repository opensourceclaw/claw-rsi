/**
 * claw-rsi v5.3.0 — HistoryStore tests
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { HistoryStore } from "../src/history-store.js";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

function makeRecord(id: string, overrides: any = {}): any {
  return {
    proposalId: id, title: `Proposal ${id}`, targetModule: "mem", action: "tune", risk: "low",
    finalStatus: "applied", effect: { proposalId: id, beforeMetrics: { a: 0.5 }, afterMetrics: { a: 0.6 },
      appliedAt: Date.now(), measuredAt: Date.now(), effect: "improved", delta: { a: 0.1 } },
    addedToQueueAt: Date.now(), appliedAt: Date.now(), verifiedAt: null, recordedAt: Date.now(), ...overrides,
  };
}

describe("HistoryStore", () => {
  let tmpDir: string;

  beforeEach(() => { tmpDir = path.join(os.tmpdir(), `rsi-hist-${Date.now()}`); fs.mkdirSync(tmpDir, { recursive: true }); });
  afterEach(() => { try { fs.rmSync(tmpDir, { recursive: true }); } catch {} });

  it("records and queries by targetModule", () => {
    const store = new HistoryStore(path.join(tmpDir, "history.json"));
    store.record(makeRecord("p1", { targetModule: "mem" }));
    store.record(makeRecord("p2", { targetModule: "cog" }));
    expect(store.query({ targetModule: "mem" }).length).toBe(1);
  });

  it("queries by action", () => {
    const store = new HistoryStore(path.join(tmpDir, "history.json"));
    store.record(makeRecord("p1", { action: "tune" }));
    store.record(makeRecord("p2", { action: "replace" }));
    expect(store.query({ action: "tune" }).length).toBe(1);
  });

  it("queries by time range", () => {
    const store = new HistoryStore(path.join(tmpDir, "history.json"));
    const now = Date.now();
    store.record(makeRecord("p1", { recordedAt: now - 100000 }));
    store.record(makeRecord("p2", { recordedAt: now - 100 }));
    expect(store.query({ fromTime: now - 500 }).length).toBe(1);
  });

  it("persists and loads", () => {
    const p = path.join(tmpDir, "history.json");
    const store = new HistoryStore(p);
    store.record(makeRecord("p1"));
    const store2 = new HistoryStore(p);
    expect(store2.getAll().length).toBe(1);
  });

  it("updates existing record", () => {
    const store = new HistoryStore(path.join(tmpDir, "history.json"));
    store.record(makeRecord("p1", { finalStatus: "applied" }));
    store.record(makeRecord("p1", { finalStatus: "verified" }));
    expect(store.get("p1")!.finalStatus).toBe("verified");
  });

  it("prunes old records", () => {
    const store = new HistoryStore(path.join(tmpDir, "history.json"));
    store.record(makeRecord("p1", { recordedAt: Date.now() - 200000000 }));
    store.record(makeRecord("p2", { recordedAt: Date.now() }));
    const removed = store.prune(100000);
    expect(removed).toBe(1);
    expect(store.getAll().length).toBe(1);
  });

  it("getAll returns all", () => {
    const store = new HistoryStore(path.join(tmpDir, "history.json"));
    store.record(makeRecord("p1"));
    store.record(makeRecord("p2"));
    expect(store.getAll().length).toBe(2);
  });

  it("empty store returns empty array", () => {
    const store = new HistoryStore(path.join(tmpDir, "history.json"));
    expect(store.getAll()).toEqual([]);
    expect(store.query({})).toEqual([]);
  });
});
