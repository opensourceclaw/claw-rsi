/**
 * S4-M3 — minimal deterministic routers + task envelope pass-through (ruling 4).
 */

import { describe, it, expect } from "vitest";
import {
  DEFAULT_REGIME_CONFIDENCE_MIN,
  RegimeTagRouter,
  SingleProfileRouter,
} from "../src/environment/profile-router.js";
import { makeTaskEnvelope } from "../src/environment/task-envelope.js";
import type { ProfileSummary, TaskEnvelope } from "../src/environment/types.js";

function summary(profileRef: string, regimeTags: string[]): ProfileSummary {
  return { profileRef, contentHash: `hash-${profileRef}`, regimeTags };
}

const task = (over: Partial<TaskEnvelope> = {}): TaskEnvelope => ({
  taskId: "t1",
  input: { prompt: "x" },
  regime: null,
  reveal: null,
  origin: { source: "test", ref: "run-1" },
  ...over,
});

describe("S4-M3 — SingleProfileRouter", () => {
  it("routes every task to the default profile", async () => {
    const router = new SingleProfileRouter("default@1.0.0");
    const profiles = [summary("default@1.0.0", [])];
    expect(await router.route(task(), profiles)).toBe("default@1.0.0");
    expect(
      await router.route(task({ regime: { id: "coding/ts", source: "declared" } }), profiles),
    ).toBe("default@1.0.0");
  });

  it("fails closed when the registry is empty or the default is missing", async () => {
    const router = new SingleProfileRouter("default@1.0.0");
    await expect(router.route(task(), [])).rejects.toThrow(/no harness profiles/);
    await expect(router.route(task(), [summary("other@1", [])])).rejects.toThrow(
      /not registered/,
    );
  });
});

describe("S4-M3 — RegimeTagRouter", () => {
  const profiles = [
    summary("default@1.0.0", []),
    summary("ts@1.0.0", ["coding/typescript"]),
    summary("py@1.0.0", ["coding/python"]),
    summary("ts-alt@1.0.0", ["coding/typescript"]),
  ];

  const router = new RegimeTagRouter({ defaultProfileRef: "default@1.0.0" });

  it("routes a declared regime to its profile (deterministic tie-break)", async () => {
    expect(
      await router.route(task({ regime: { id: "coding/typescript", source: "declared" } }), profiles),
    ).toBe("ts-alt@1.0.0"); // lexicographic first between ts and ts-alt
    expect(
      await router.route(task({ regime: { id: "coding/python", source: "declared" } }), profiles),
    ).toBe("py@1.0.0");
  });

  it("falls back to default with no regime or an unmatched regime", async () => {
    expect(await router.route(task(), profiles)).toBe("default@1.0.0");
    expect(
      await router.route(task({ regime: { id: "unknown", source: "declared" } }), profiles),
    ).toBe("default@1.0.0");
  });

  it("uses a derived label only above the conservative confidence threshold", async () => {
    expect(
      await router.route(
        task({ regime: { id: "coding/python", source: "derived", confidence: 0.95 } }),
        profiles,
      ),
    ).toBe("py@1.0.0");
    expect(
      await router.route(
        task({ regime: { id: "coding/python", source: "derived", confidence: 0.5 } }),
        profiles,
      ),
    ).toBe("default@1.0.0");
    expect(
      await router.route(task({ regime: { id: "coding/python", source: "derived" } }), profiles),
    ).toBe("default@1.0.0");
  });

  it("honours a configured confidence threshold and rejects invalid values", async () => {
    const lenient = new RegimeTagRouter({
      defaultProfileRef: "default@1.0.0",
      minDerivedConfidence: 0.4,
    });
    expect(
      await lenient.route(
        task({ regime: { id: "coding/python", source: "derived", confidence: 0.5 } }),
        profiles,
      ),
    ).toBe("py@1.0.0");
    expect(DEFAULT_REGIME_CONFIDENCE_MIN).toBe(0.8);
    expect(
      () => new RegimeTagRouter({ defaultProfileRef: "d", minDerivedConfidence: 2 }),
    ).toThrow(/within \[0,1\]/);
  });

  it("is deterministic for identical input", async () => {
    const input = task({ regime: { id: "coding/typescript", source: "declared" } });
    const first = await router.route(input, profiles);
    const second = await router.route(input, profiles);
    expect(second).toBe(first);
  });

  it("fails closed when the fallback profile is missing", async () => {
    await expect(router.route(task(), [summary("other@1", ["coding/ts"])])).rejects.toThrow(
      /not registered/,
    );
  });
});

describe("S4-M3 — TaskEnvelope pass-through", () => {
  it("passes regime/reveal through and uses null when absent", () => {
    const revealed = makeTaskEnvelope({
      taskId: "t1",
      input: { prompt: "x" },
      regime: { id: "coding/ts", source: "declared" },
      reveal: { at: 123, basis: "test-result-committed" },
      difficulty: 0.4,
      origin: { source: "bank", ref: "run-1" },
    });
    expect(revealed.regime).toEqual({ id: "coding/ts", source: "declared" });
    expect(revealed.reveal).toEqual({ at: 123, basis: "test-result-committed" });
    expect(revealed.difficulty).toBe(0.4);

    const bare = makeTaskEnvelope({
      taskId: "t2",
      input: { prompt: "y" },
      origin: { source: "bank", ref: "run-2" },
    });
    expect(bare.regime).toBeNull();
    expect(bare.reveal).toBeNull();
  });

  it("rejects permission-bearing envelopes at ingress", () => {
    expect(() =>
      makeTaskEnvelope({
        taskId: "t3",
        input: { permissions: ["deploy"] },
        origin: { source: "bank", ref: "run-3" },
      } as unknown as Parameters<typeof makeTaskEnvelope>[0]),
    ).toThrow(/forbidden permission key/);
  });
});
