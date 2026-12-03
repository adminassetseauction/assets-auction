import { defineConfig } from "@playwright/test";

// Runs against a fresh production build served on port 3200, against the Postgres in DATABASE_URL (use a scratch database: each test run wipes and reseeds it).
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  workers: 1,
  reporter: "list",
  use: { baseURL: "http://localhost:3200", channel: "chrome" },
  // Builds first, so every test command runs against the current code and never against a missing or old build.
  webServer: { command: "npx next build && npx next start -p 3200", url: "http://localhost:3200/login", env: { ALLOW_DEMO_RESET: "1" }, reuseExistingServer: false, timeout: 400_000 },
});
