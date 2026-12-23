import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Point tests at a separate database by putting DATABASE_URL in .env.test (e.g. a Neon branch).
// Without it they use .env; every test user lives under @test.mindvault.local and is deleted afterwards.
if (existsSync(".env.test")) process.loadEnvFile(".env.test");

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    setupFiles: ["tests/setup.ts"],
    env: {
      NODE_ENV: "test",
      AI_PROVIDER: "mock", // never spend real AI quota in tests
      STORAGE_DIR: ".test-storage",
      CLIENT_URL: "http://localhost:5173",
    },
    // Files share one database and per-IP rate limits, so run them one at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
