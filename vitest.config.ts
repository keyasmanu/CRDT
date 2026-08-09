import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.ts"],
    testTimeout: 30_000,
    // Property tests are slow. Keep them honest, not flaky.
    pool: "threads",
    reporters: ["default"],
  },
});
