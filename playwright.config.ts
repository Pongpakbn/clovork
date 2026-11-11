import { defineConfig, devices } from "@playwright/test"

// End-to-end tests against a PRODUCTION server (`next start`): it exercises
// the real service worker and avoids Next's one-dev-server-per-folder lock.
// Run `npm run build` first — `npm run test:e2e` does both.
const PORT = 3100

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Locally, drive the installed Chrome (no browser download); CI
        // installs Playwright's own Chromium.
        ...(process.env.CI ? {} : { channel: "chrome" }),
      },
    },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
