import { defineConfig, devices } from "@playwright/test";

// Smoke tests: the production build (`next start`) on a local Postgres 18 rebuilt from db/schema.sql and seeded
// with db/seed.sql (tests/db-setup.mjs), driven with Chromium. Runs in CI's required `test` job; the flows are
// listed in AGENTS.md "Critical flows".

const PORT = Number(process.env.SMOKE_PORT ?? 3110);
const DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!DATABASE_URL) throw new Error("TEST_DATABASE_URL must be set (see tests/db-setup.mjs)");
// tests/db-setup.mjs also refuses non-local hosts; fail before starting anything.
if (!["localhost", "127.0.0.1"].includes(new URL(DATABASE_URL).hostname)) throw new Error("TEST_DATABASE_URL must point at localhost");

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 3,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "./playwright-report" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Read-only pages, so the seed is loaded once, before the server starts.
    command: `node tests/db-setup.mjs && npx next start -p ${PORT}`,
    cwd: "..",
    url: `http://localhost:${PORT}/method`,
    timeout: 60_000,
    reuseExistingServer: !process.env.CI,
    stdout: "pipe",
    stderr: "pipe",
    env: { NODE_ENV: "production", DATABASE_URL, TEST_DATABASE_URL: DATABASE_URL },
  },
});
