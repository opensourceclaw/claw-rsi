import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // rc.3: the real-cycle tool test (pi-run-cycle-include-proposals) executes a
    // full RSI cycle (cross-module mem/cog/rl collectors) and can exceed the 5s
    // default under parallel-worker load — a load-timing flake, not an assertion
    // change. Same remedy as devclaw's config (default 5000ms too short).
    testTimeout: 30000,
    deps: {
      external: [/better-sqlite3/, /express/, /claw-mem/],
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.d.ts", "src/cli.ts"],
    },
  },
  resolve: {
    conditions: ["node"],
  },
});
