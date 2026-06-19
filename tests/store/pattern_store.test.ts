import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { PatternStore } from "../../src/store/pattern_store";
import { unlinkSync } from "fs";

const TEST_DB = "data/test-patterns.db";

describe("PatternStore", () => {
  let store: PatternStore;

  const samplePatterns = [
    { id: "p1", type: "api_usage" as const, content: "Use fetch API", source: "claw-mem", frequency: 5, confidence: 0.9, firstSeen: 1000, lastSeen: 2000 },
    { id: "p2", type: "error_recovery" as const, content: "Retry on failure", source: "claw-mem", frequency: 3, confidence: 0.8, firstSeen: 1000, lastSeen: 2000 },
    { id: "p3", type: "api_usage" as const, content: "Use async/await", source: "claw-ctx", frequency: 7, confidence: 0.95, firstSeen: 1500, lastSeen: 3000 },
  ];

  beforeEach(() => { store = new PatternStore(TEST_DB); });
  afterEach(() => {
    store.close();
    try { unlinkSync(TEST_DB); } catch {}
  });

  it("inserts and queries patterns", () => {
    store.insertBatch(samplePatterns);
    const result = store.query();
    expect(result.total).toBe(3);
  });

  it("getById returns pattern", () => {
    store.insertBatch(samplePatterns);
    const p = store.getById("p1");
    expect(p!.content).toBe("Use fetch API");
  });

  it("getById returns null for missing", () => {
    expect(store.getById("nonexistent")).toBeNull();
  });

  it("queries with type filter", () => {
    store.insertBatch(samplePatterns);
    const result = store.query({ type: "api_usage" });
    expect(result.total).toBe(2);
  });

  it("queries with project filter", () => {
    store.insertBatch(samplePatterns);
    const result = store.query({ project: "claw-ctx" });
    expect(result.total).toBe(1);
  });

  it("queries with confidence threshold", () => {
    store.insertBatch(samplePatterns);
    const result = store.query({ minConfidence: 0.85 });
    expect(result.total).toBe(2);
  });

  it("searches by keyword", () => {
    store.insertBatch(samplePatterns);
    const results = store.search("fetch");
    expect(results.length).toBe(1);
    expect(results[0]!.id).toBe("p1");
  });

  it("search returns partial matches", () => {
    store.insertBatch(samplePatterns);
    const results = store.search("retry");
    expect(results.length).toBe(1);
  });

  it("updates pattern", () => {
    store.insertBatch(samplePatterns);
    const ok = store.update("p1", { confidence: 0.99 });
    expect(ok).toBe(true);
    const p = store.getById("p1");
    expect(p!.confidence).toBe(0.99);
  });

  it("deletes pattern", () => {
    store.insertBatch(samplePatterns);
    const ok = store.delete("p2");
    expect(ok).toBe(true);
    expect(store.getById("p2")).toBeNull();
  });

  it("getStats returns correct counts", () => {
    store.insertBatch(samplePatterns);
    const stats = store.getStats();
    expect(stats.totalPatterns).toBe(3);
    expect(stats.byType.api_usage).toBe(2);
    expect(stats.byType.error_recovery).toBe(1);
    expect(stats.byProject["claw-mem"]).toBe(2);
  });

  it("count returns total", async () => {
    store.insertBatch(samplePatterns);
    const c = await store.count();
    expect(c).toBe(3);
  });

  it("cross domain insert and query", () => {
    store.insertBatch(samplePatterns);
    store.insertCrossDomain([
      { patternA: "p1", patternB: "p3", domainA: "claw-mem", domainB: "claw-ctx", similarity: 0.8, matchedAt: Date.now() },
    ]);
    const matches = store.getCrossDomain(0.7);
    expect(matches.length).toBe(1);
    expect(matches[0]!.similarity).toBe(0.8);
  });

  it("getAllPatterns returns all", () => {
    store.insertBatch(samplePatterns);
    const all = store.getAllPatterns();
    expect(all.length).toBe(3);
  });
});
