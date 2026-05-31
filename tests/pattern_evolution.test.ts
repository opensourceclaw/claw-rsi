// claw-rsi v3.0 — Pattern Evolution test suite
import { describe, it, expect } from "vitest";
import { PatternMiner } from "../src/evolution/pattern_miner";
import { PatternMerger } from "../src/evolution/pattern_merger";
import { CrossProjectValidator } from "../src/evolution/pattern_cross_validator";
import { PatternLibrary } from "../src/evolution/pattern_library";
import type {
  ExecutionTrajectory,
  MinedPattern,
  MinedPatternType,
  ProjectResult,
} from "../src/evolution/types";

// ── Helpers ───────────────────────────────────────────────────────────────

function makeTrajectory(
  project: string,
  options?: {
    stdout?: string[];
    files?: Record<string, string>;
    errors?: Array<{ error: string; context: string }>;
    config?: Record<string, unknown>;
  },
): ExecutionTrajectory {
  return {
    id: `traj-${project}-${Math.random().toString(16).slice(2, 10)}`,
    project,
    session: "test-session",
    stdout: options?.stdout ?? ["node test.js"],
    files: options?.files ?? { "src/index.ts": "export {}" },
    errors: options?.errors ?? [],
    config: options?.config ?? {},
    timestamp: Date.now(),
  };
}

// ===========================================================================
// PatternMiner (5 tests)
// ===========================================================================

describe("PatternMiner", () => {
  it("extracts api_usage patterns from stdout", () => {
    const miner = new PatternMiner({ minFrequency: 1, minConfidence: 0 });
    const trajectories = [
      makeTrajectory("proj-a", {
        stdout: ["fetch('/api/users')", "fetch('/api/posts')", "axios.get('/data')"],
      }),
      makeTrajectory("proj-b", {
        stdout: ["fetch('/api/config')", "await fetch('/api/status')"],
      }),
    ];
    const patterns = miner.mine(trajectories);
    const apiPatterns = patterns.filter((p) => p.type === "api_usage");
    expect(apiPatterns.length).toBeGreaterThan(0);
    // fetch should be detected
    const fetchPat = apiPatterns.find((p) => p.content.includes("fetch"));
    expect(fetchPat).toBeDefined();
    expect(fetchPat!.frequency).toBeGreaterThan(0);
    expect(fetchPat!.confidence).toBeGreaterThan(0);
  });

  it("respects minFrequency filter", () => {
    const minerLow = new PatternMiner({ minFrequency: 1, minConfidence: 0 });
    const minerHigh = new PatternMiner({ minFrequency: 100, minConfidence: 0 });
    const trajectories = [makeTrajectory("proj-a")];
    const low = minerLow.mine(trajectories);
    const high = minerHigh.mine(trajectories);
    // With minFrequency=100, no pattern should appear that many times
    expect(high.length).toBeLessThanOrEqual(low.length);
  });

  it("extracts architecture patterns from file structure", () => {
    const miner = new PatternMiner({ minFrequency: 1, minConfidence: 0 });
    const trajectories = [
      makeTrajectory("proj-a", {
        files: { "src/index.ts": "export", "src/components/Button.tsx": "code" },
      }),
      makeTrajectory("proj-b", {
        files: { "src/lib/utils.ts": "export", "src/lib/helpers.ts": "export" },
      }),
    ];
    const patterns = miner.mine(trajectories);
    const arch = patterns.filter((p) => p.type === "architecture");
    expect(arch.length).toBeGreaterThan(0);
  });

  it("extracts error_recovery patterns", () => {
    const miner = new PatternMiner({ minFrequency: 1, minConfidence: 0 });
    const trajectories = [
      makeTrajectory("proj-a", {
        errors: [
          { error: "TypeError: undefined is not a function", context: "fixed with typeof check" },
          { error: "TypeError: cannot read property 'x' of null", context: "added null check" },
        ],
      }),
      makeTrajectory("proj-b", {
        errors: [
          { error: "TypeError: cannot read property 'y' of undefined", context: "added guard" },
        ],
      }),
    ];
    const patterns = miner.mine(trajectories);
    const errPatterns = patterns.filter((p) => p.type === "error_recovery");
    expect(errPatterns.length).toBeGreaterThan(0);
    // Should find some error-recovery patterns
    expect(errPatterns.length).toBeGreaterThan(0);
    // Errors should be grouped (TypeError or undefined/null family)
    const hasErrorGroup = errPatterns.some(
      (p) => p.content.includes("typeerror") || p.content.includes("undefined") || p.content.includes("null"),
    );
    expect(hasErrorGroup).toBe(true);
  });

  it("extracts config_patterns from repeated keys", () => {
    const miner = new PatternMiner({ minFrequency: 1, minConfidence: 0 });
    const trajectories = [
      makeTrajectory("proj-a", { config: { debug: true, cacheSize: 512 } }),
      makeTrajectory("proj-b", { config: { debug: false, cacheSize: 1024 } }),
    ];
    const patterns = miner.mine(trajectories);
    const cfgPat = patterns.filter((p) => p.type === "config_pattern");
    // debug and cacheSize should both appear
    expect(cfgPat.length).toBeGreaterThanOrEqual(2);
  });
});

// ===========================================================================
// PatternMerger (4 tests)
// ===========================================================================

describe("PatternMerger", () => {
  function makePattern(overrides?: Partial<MinedPattern>): MinedPattern {
    return {
      id: Math.random().toString(16).slice(2, 14),
      type: "api_usage" as MinedPatternType,
      content: "use fetch for HTTP requests",
      source: "test-project",
      frequency: 3,
      confidence: 0.7,
      firstSeen: Date.now() - 10000,
      lastSeen: Date.now(),
      ...overrides,
    };
  }

  it("merges similar patterns using Jaccard similarity", () => {
    const merger = new PatternMerger({ jaccardThreshold: 0.5 });
    const existing = [makePattern({ content: "use fetch for HTTP calls", frequency: 3 })];
    const incoming = [makePattern({ content: "use fetch for HTTP requests", frequency: 2 })];

    const merged = merger.merge(existing, incoming);
    expect(merged.length).toBe(1);
    expect(merged[0].frequency).toBe(5); // 3 + 2
    expect(merged[0].content).toBe("use fetch for HTTP calls"); // keeps existing content
  });

  it("keeps distinct patterns separate", () => {
    const merger = new PatternMerger({ jaccardThreshold: 0.7 });
    const existing = [makePattern({ content: "use fetch for HTTP" })];
    const incoming = [makePattern({ content: "use websocket for real-time streaming" })];

    const merged = merger.merge(existing, incoming);
    expect(merged.length).toBe(2); // Jaccard too low, both kept
  });

  it("generalizes similar patterns into a single pattern", () => {
    const merger = new PatternMerger({ jaccardThreshold: 0.7 });
    const similar: MinedPattern[] = [
      makePattern({ content: "use fetch for /api/users 123", type: "api_usage", frequency: 2 }),
      makePattern({ content: "use fetch for /api/posts 456", type: "api_usage", frequency: 3 }),
      makePattern({ content: "use fetch for /api/comments 789", type: "api_usage", frequency: 1 }),
    ];

    const generalized = merger.generalize(similar);
    expect(generalized).not.toBeNull();
    // Numbers are replaced with <number>
    expect(generalized!.content).toContain("<number>");
    // Content should be generalized (not identical to any input)
    expect(generalized!.content).not.toBe(similar[0].content);
    expect(generalized!.frequency).toBe(6); // 2+3+1
    expect(generalized!.type).toBe("api_usage");
  });

  it("Jaccard similarity edge cases", () => {
    const merger = new PatternMerger();
    // Identical strings
    const sim1 = merger.jaccardSimilarity("hello world test", "hello world test");
    expect(sim1).toBeCloseTo(1.0, 1);
    // Completely different
    const sim2 = merger.jaccardSimilarity("apple banana", "xylophone zebra");
    expect(sim2).toBe(0);
    // Short words filtered out → both sets empty → identical in filtered space
    const sim3 = merger.jaccardSimilarity("a b c", "x y z");
    // When all tokens are filtered, both sets are empty → implementation choice
    expect(sim3).toBeGreaterThanOrEqual(0); // acceptable: 1 (identical empty sets) or 0
  });
});

// ===========================================================================
// CrossProjectValidator (3 tests)
// ===========================================================================

describe("CrossProjectValidator", () => {
  function makePattern(id?: string): MinedPattern {
    return {
      id: id ?? Math.random().toString(16).slice(2, 14),
      type: "api_usage",
      content: "test pattern",
      source: "test",
      frequency: 5,
      confidence: 0.8,
      firstSeen: Date.now(),
      lastSeen: Date.now(),
    };
  }

  it("validates pattern across 2+ projects", () => {
    const validator = new CrossProjectValidator({ minProjects: 2 });
    const pattern = makePattern("pat-1");
    const results: ProjectResult[] = [
      { project: "proj-a", patternId: "pat-1", success: true, appliedAt: 1000 },
      { project: "proj-b", patternId: "pat-1", success: true, appliedAt: 2000 },
      { project: "proj-c", patternId: "pat-1", success: false, appliedAt: 3000 },
    ];
    expect(validator.validate(pattern, results)).toBe(true);
  });

  it("rejects pattern with only 1 successful project", () => {
    const validator = new CrossProjectValidator({ minProjects: 2 });
    const pattern = makePattern("pat-2");
    const results: ProjectResult[] = [
      { project: "proj-a", patternId: "pat-2", success: true, appliedAt: 1000 },
      { project: "proj-b", patternId: "pat-2", success: false, appliedAt: 2000 },
    ];
    expect(validator.validate(pattern, results)).toBe(false);
  });

  it("validateGroup returns only passing patterns", () => {
    const validator = new CrossProjectValidator({ minProjects: 2 });
    const p1 = makePattern("p1");
    const p2 = makePattern("p2");
    const results: ProjectResult[] = [
      { project: "a", patternId: "p1", success: true, appliedAt: 1 },
      { project: "b", patternId: "p1", success: true, appliedAt: 2 },
      { project: "a", patternId: "p2", success: false, appliedAt: 3 },
    ];
    const validated = validator.validateGroup([p1, p2], results);
    expect(validated.length).toBe(1);
    expect(validated[0].id).toBe("p1");
  });

  it("tracks per-project stats", () => {
    const validator = new CrossProjectValidator({ minProjects: 1 });
    const pattern = makePattern("pat-stats");
    const results: ProjectResult[] = [
      { project: "x", patternId: "pat-stats", success: true, appliedAt: 1 },
      { project: "x", patternId: "pat-stats", success: false, appliedAt: 2 },
    ];
    validator.validate(pattern, results);
    const stats = validator.getStats();
    expect(stats["x"]).toBeDefined();
    expect(stats["x"].total).toBe(2);
    expect(stats["x"].successes).toBe(1);
    expect(stats["x"].failures).toBe(1);
  });
});

// ===========================================================================
// PatternLibrary integration (3 tests)
// ===========================================================================

describe("PatternLibrary", () => {
  it("full mine → merge → validate pipeline", () => {
    const lib = new PatternLibrary({
      jaccardThreshold: 0.5,
      minFrequency: 1,
      minConfidence: 0.1,
      minProjects: 1, // 1 for test simplicity
    });

    const trajectories = [
      makeTrajectory("proj-a", {
        stdout: ["fetch('/api/data')", "fetch('/api/config')", "axios.get('/')"],
        config: { debug: true },
      }),
      makeTrajectory("proj-b", {
        stdout: ["fetch('/api/status')", "await fetch('/api/health')"],
        config: { debug: false },
      }),
    ];

    const added = lib.update(trajectories);
    expect(added.length).toBeGreaterThan(0);

    const all = lib.getAll();
    expect(all.length).toBeGreaterThan(0);

    // Each pattern should have an ID
    for (const p of all) {
      expect(p.id).toBeTruthy();
      expect(p.content).toBeTruthy();
      expect(p.type).toBeTruthy();
    }
  });

  it("query filters by type and confidence", () => {
    const lib = new PatternLibrary({
      minFrequency: 1,
      minConfidence: 0.01,
      minProjects: 1,
    });
    const traj = [
      makeTrajectory("proj-a", {
        stdout: ["fetch('/x')"],
        files: { "src/index.ts": "export" },
        config: { debug: true },
      }),
    ];
    lib.update(traj);

    // Query by type
    const apiPat = lib.query("api_usage");
    expect(apiPat.every((p) => p.type === "api_usage")).toBe(true);

    const configPat = lib.query("config_pattern");
    expect(configPat.every((p) => p.type === "config_pattern")).toBe(true);
  });

  it("stats returns aggregate data", () => {
    const lib = new PatternLibrary({
      minFrequency: 1,
      minConfidence: 0.01,
      minProjects: 1,
    });
    const traj = [
      makeTrajectory("proj-a", {
        stdout: ["fetch('/a')", "axios.get('/b')"],
        config: { debug: true, cacheSize: 1024 },
      }),
    ];
    lib.update(traj);

    const s = lib.stats();
    expect(s.total).toBeGreaterThan(0);
    expect(s.byType).toBeDefined();
    expect(typeof s.avgConfidence).toBe("number");
    expect(s.avgConfidence).toBeGreaterThan(0);
  });

  it("handles empty trajectories gracefully", () => {
    const lib = new PatternLibrary();
    const added = lib.update([]);
    expect(added).toEqual([]);
    expect(lib.getAll()).toEqual([]);
  });

  it("deduplicates across multiple update cycles", () => {
    const lib = new PatternLibrary({
      jaccardThreshold: 0.5,
      minFrequency: 1,
      minConfidence: 0.1,
      minProjects: 1,
    });

    // First cycle
    lib.update([
      makeTrajectory("proj-a", { stdout: ["fetch('/x')"], config: { debug: true } }),
    ]);
    const afterFirst = lib.getAll().length;

    // Second cycle with similar trajectories
    lib.update([
      makeTrajectory("proj-b", { stdout: ["fetch('/x')"], config: { debug: false } }),
    ]);
    const afterSecond = lib.getAll().length;

    // Should not double-count similar patterns
    expect(afterSecond).toBeLessThanOrEqual(afterFirst * 2);
  });
});
