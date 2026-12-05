import { defineConfig, devices } from "@playwright/test"

// End-to-end tests against a PRODUCTION server (`next start`): it exercises
// the real service worker and avoids Next's one-dev-server-per-folder lock.
// Run `npm run build` first — `npm run test:e2e` does both.
const PORT = 3100

// A production build only accepts an https origin, so the app URL is a fixed fake one; nothing calls it. The tests only read
// the redirect target the proxy builds from it.
export const E2E_APP_URL = "https://clovork.e2e.test"

export default defineConfig({
  testDir: "./e2e",
  // The timer tests need a signed-in session, which a local test server cannot get from the Workspace. Run them against a
  // Vercel preview, or remove this line when the project has a fake issuer for tests.
  testIgnore: ["**/timer.spec.ts"],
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
    env: {
      WDS_AUTH_APP_URL: E2E_APP_URL,
      WDS_AUTH_HUB_URL: "https://hub.e2e.test",
      WDS_AUTH_ISSUER_URL: "https://issuer.e2e.test",
      WDS_AUTH_CLIENT_ID: "e2e-client",
      WDS_AUTH_CLIENT_SECRET: "e2e-only-not-a-secret",
    },
  },
})
