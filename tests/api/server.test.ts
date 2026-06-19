import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { PatternQueryAPI } from "../../src/api/server";
import { unlinkSync } from "fs";

const TEST_DB = "data/test-api-patterns.db";

describe("PatternQueryAPI", () => {
  let api: PatternQueryAPI;

  beforeEach(async () => {
    api = new PatternQueryAPI({ port: 3002, dbPath: TEST_DB });
    await api.start();
  });

  afterEach(async () => {
    await api.stop();
    try { unlinkSync(TEST_DB); } catch {}
  });

  async function fetchAPI(path: string, options?: RequestInit) {
    const res = await fetch(`http://localhost:3002${path}`, options);
    return { status: res.status, data: await res.json() };
  }

  it("GET /health returns ok", async () => {
    const { status, data } = await fetchAPI("/health");
    expect(status).toBe(200);
    expect(data.status).toBe("ok");
  });

  it("GET /api/v1/patterns returns empty if no data", async () => {
    const { status, data } = await fetchAPI("/api/v1/patterns");
    expect(status).toBe(200);
    expect(data.total).toBe(0);
    expect(data.patterns).toEqual([]);
  });

  it("GET /api/v1/patterns/:id returns 404 for missing", async () => {
    const { status, data } = await fetchAPI("/api/v1/patterns/nonexistent");
    expect(status).toBe(404);
    expect(data.error).toBe("not found");
  });

  it("GET /api/v1/patterns/search requires query", async () => {
    const { status, data } = await fetchAPI("/api/v1/patterns/search?q=test");
    expect(status).toBe(200);
    expect(data.patterns).toEqual([]);
  });

  it("GET /api/v1/patterns/search missing q returns 400", async () => {
    const { status } = await fetchAPI("/api/v1/patterns/search");
    expect(status).toBe(400);
  });

  it("POST /api/v1/patterns/mine returns patterns", async () => {
    const { status, data } = await fetchAPI("/api/v1/patterns/mine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project: "test",
        trajectories: [{ id: "t1", project: "test", session: "s1", stdout: ["ok"], files: {}, errors: [], config: {}, timestamp: 1 }],
      }),
    });
    expect(status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.mined).toBeGreaterThanOrEqual(0);
  });

  it("POST /api/v1/patterns/mine returns 400 missing fields", async () => {
    const { status } = await fetchAPI("/api/v1/patterns/mine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(status).toBe(400);
  });

  it("GET /api/v1/stats returns stats", async () => {
    const { status, data } = await fetchAPI("/api/v1/stats");
    expect(status).toBe(200);
    expect(data).toHaveProperty("totalPatterns");
    expect(data).toHaveProperty("byType");
  });

  it("GET /api/v1/patterns/cross-domain returns empty", async () => {
    const { status, data } = await fetchAPI("/api/v1/patterns/cross-domain");
    expect(status).toBe(200);
    expect(data.count).toBe(0);
  });

  it("GET /api/v1/patterns with type filter", async () => {
    const { status, data } = await fetchAPI("/api/v1/patterns?type=api_usage&limit=10");
    expect(status).toBe(200);
    expect(data).toHaveProperty("total");
    expect(data).toHaveProperty("patterns");
  });
});
