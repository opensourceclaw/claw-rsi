import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { PatternStore } from "../../src/store/pattern_store";
import { CrossDomainPatterns } from "../../src/cortex/cross_domain";
import { unlinkSync } from "fs";

const TEST_DB = "data/test-cd-patterns.db";

describe("CrossDomainPatterns", () => {
  let store: PatternStore;
  let cd: CrossDomainPatterns;

  beforeEach(() => {
    store = new PatternStore(TEST_DB);
    cd = new CrossDomainPatterns(store, { minSimilarity: 0.3 });
  });

  afterEach(() => {
    store.close();
    try { unlinkSync(TEST_DB); } catch {}
  });

  it("finds cross-domain matches", async () => {
    store.insertBatch([
      { id: "a1", type: "api_usage" as const, content: "Use fetch with retry pattern", source: "claw-mem", frequency: 5, confidence: 0.9, firstSeen: 1000, lastSeen: 2000 },
      { id: "b1", type: "api_usage" as const, content: "HTTP fetch with retry mechanism", source: "claw-ctx", frequency: 4, confidence: 0.85, firstSeen: 1500, lastSeen: 2500 },
    ]);

    const results = await cd.findCrossDomain();
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]!.similarity).toBeGreaterThan(0);
  });

  it("different patterns have low similarity", async () => {
    store.insertBatch([
      { id: "a1", type: "api_usage" as const, content: "fetch retry pattern", source: "claw-mem", frequency: 5, confidence: 0.9, firstSeen: 1000, lastSeen: 2000 },
      { id: "b1", type: "api_usage" as const, content: "completely different unrelated concept", source: "claw-ctx", frequency: 3, confidence: 0.7, firstSeen: 1500, lastSeen: 2500 },
    ]);

    const results = await cd.findCrossDomain();
    expect(results.length).toBe(0);
  });

  it("empty store returns empty", async () => {
    const results = await cd.findCrossDomain();
    expect(results.length).toBe(0);
  });

  it("extractKeywords removes stop words", () => {
    const kw = CrossDomainPatterns.extractKeywords("the fetch API for retry mechanism");
    expect(kw).toContain("fetch");
    expect(kw).toContain("retry");
    expect(kw).toContain("api");
    expect(kw).not.toContain("the");
    expect(kw).not.toContain("for");
  });

  it("jaccardSimilarity computes correctly", () => {
    const sim = CrossDomainPatterns.jaccardSimilarity("fetch retry pattern", "fetch retry mechanism");
    expect(sim).toBeGreaterThan(0.3);
  });

  it("jaccardSimilarity returns 0 for no overlap", () => {
    const sim = CrossDomainPatterns.jaccardSimilarity("apple", "banana");
    expect(sim).toBe(0);
  });

  it("extractSharedKeywords finds common words", () => {
    const shared = CrossDomainPatterns.extractSharedKeywords("fetch retry pattern mechanism", "retry pattern handler mechanism");
    expect(shared).toContain("retry");
    expect(shared).toContain("pattern");
    expect(shared).toContain("mechanism");
  });
});
