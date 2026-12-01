import { defineConfig } from "@playwright/test";

// In CI the browser is installed with `npx playwright install chromium`.
// Locally you can point at an existing Chromium with PW_CHROMIUM_PATH.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://localhost:4173", launchOptions: { executablePath } },
  webServer: { command: "npm run build && npm run preview -- --port 4173", url: "http://localhost:4173", reuseExistingServer: true, timeout: 120_000 },
});
