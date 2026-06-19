import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    include: ["tests/**/*.test.ts"],
    environment: "node",
    deps: {
      external: [/better-sqlite3/, /express/, /claw-mem/],
    },
  },
  resolve: {
    conditions: ["node"],
  },
});
