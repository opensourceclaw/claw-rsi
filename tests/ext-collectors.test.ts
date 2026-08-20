/**
 * claw-rsi — extended module collectors (v2-COVERAGE)
 *
 * claw-eva/obs/link/net/neoclaw are not installed in this repo, so every
 * collector exercises the graceful-degradation path (0.3).
 */
import { describe, it, expect } from "vitest";
import {
  createEvaCollectors,
  evaHealthCollector,
  evaCoverageCollector,
  evaPerformanceCollector,
  createObsCollectors,
  obsHealthCollector,
  obsCoverageCollector,
  obsPerformanceCollector,
  createLinkCollectors,
  linkHealthCollector,
  linkCoverageCollector,
  linkPerformanceCollector,
  createNetCollectors,
  netHealthCollector,
  netCoverageCollector,
  netPerformanceCollector,
  createNeoclawCollectors,
  neoclawHealthCollector,
  neoclawCoverageCollector,
  neoclawPerformanceCollector,
} from "../src/ext_collectors.js";

const groups = [
  ["eva", createEvaCollectors, [evaHealthCollector, evaCoverageCollector, evaPerformanceCollector]],
  ["obs", createObsCollectors, [obsHealthCollector, obsCoverageCollector, obsPerformanceCollector]],
  ["link", createLinkCollectors, [linkHealthCollector, linkCoverageCollector, linkPerformanceCollector]],
  ["net", createNetCollectors, [netHealthCollector, netCoverageCollector, netPerformanceCollector]],
  ["neoclaw", createNeoclawCollectors, [neoclawHealthCollector, neoclawCoverageCollector, neoclawPerformanceCollector]],
] as const;

describe("extended module collectors", () => {
  for (const [name, factory, collectors] of groups) {
    describe(`claw-${name}`, () => {
      it("factory returns 3 entries with label", () => {
        const entries = factory();
        expect(entries).toHaveLength(3);
        for (const e of entries) {
          expect(e.label).toMatch(name);
          expect(typeof e.collector).toBe("function");
        }
      });

      it("factory returns empty when disabled", () => {
        expect(factory({ enabled: false })).toHaveLength(0);
      });

      it("collectors degrade to 0.3 when module unavailable", () => {
        for (const collector of collectors) {
          expect(collector()).toBe(0.3);
        }
      });

      it("collectors stay within [0, 1]", () => {
        for (const collector of collectors) {
          const v = collector();
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
      });
    });
  }
});
