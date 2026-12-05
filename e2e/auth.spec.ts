import { test, expect } from "@playwright/test"
import { E2E_APP_URL } from "../playwright.config"

// Sign-in is the Workspace's (OAuth at the hub). These tests cover what needs no session: signed-out requests go to
// /auth/login with the page they asked for, and the PWA files and health check stay reachable.

test.describe("auth", () => {
  test("signed out -> redirect to /auth/login with returnTo", async ({ request }) => {
    const res = await request.get("/timer", { maxRedirects: 0 })
    expect(res.status()).toBe(307)
    const location = new URL(res.headers()["location"])
    expect(location.origin).toBe(E2E_APP_URL)
    expect(location.pathname).toBe("/auth/login")
    expect(location.searchParams.get("returnTo")).toBe("/timer")
  })

  test("the PWA files and the health check do not need a session", async ({ request }) => {
    for (const path of ["/manifest.json", "/sw.js", "/api/health", "/robots.txt"]) {
      const res = await request.get(path, { maxRedirects: 0 })
      expect(res.status(), path).toBe(200)
    }
  })

  test("/auth/error shows a way back to sign-in", async ({ page }) => {
    await page.goto("/auth/error?reason=session")
    await expect(page.getByRole("link", { name: "Sign in again" })).toBeVisible()
  })
})
