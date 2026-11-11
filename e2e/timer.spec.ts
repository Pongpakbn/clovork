import { test, expect, type Page } from "@playwright/test"

const TIMER_STATE = "clovork_timer_state"
const SESSIONS = "clovork_completed_sessions"

// Skip the first-run tour in every page of the context.
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    try { localStorage.setItem("clovork_onboarded", "true") } catch {}
  })
})

async function openTimer(page: Page, { running = false } = {}) {
  await page.goto("/timer")
  await expect(page.getByRole("button", { name: running ? "Pause" : "Start" })).toBeVisible()
}

test("start, pause and reset drive the countdown and the tab title", async ({ page }) => {
  await openTimer(page)
  await page.getByRole("button", { name: "Start" }).click()
  // Wait for the first tick: paused at the full length, the title rightly
  // falls back to the plain app name
  await expect(page).toHaveTitle("24:59 · Focus")
  await page.getByRole("button", { name: "Pause" }).click()
  await expect(page).toHaveTitle(/^⏸ \d\d:\d\d · Focus$/)
  await page.getByRole("button", { name: "Reset" }).click()
  await expect(page).toHaveTitle("Clovork")
})

test("reset in one tab stops the run in another", async ({ context }) => {
  const a = await context.newPage()
  await openTimer(a)
  await a.getByRole("button", { name: "Start" }).click()

  const b = await context.newPage()
  // B adopts A's running session on load
  await openTimer(b, { running: true })

  await a.getByRole("button", { name: "Reset" }).click()
  await expect(b.getByRole("button", { name: "Start" })).toBeVisible()
  await expect(b).toHaveTitle("Clovork")
})

test("a session restored after reload is counted once when it finishes", async ({ page }) => {
  await openTimer(page)
  const before = Number((await page.evaluate(k => localStorage.getItem(k), SESSIONS)) ?? 0)
  // A running work session with 3 seconds left, as if saved before a reload
  await page.evaluate(([key]) => {
    localStorage.setItem(key, JSON.stringify({
      mode: "work", isRunning: true, startTime: Date.now() - (25 * 60 - 3) * 1000, baseTimeRemaining: 25 * 60,
    }))
  }, [TIMER_STATE])
  await page.reload()
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible({ timeout: 10_000 })
  // Give a double count (the old bug) time to land before asserting
  await page.waitForTimeout(1500)
  const after = Number(await page.evaluate(k => localStorage.getItem(k), SESSIONS))
  expect(after).toBe(before + 1)
})

test("Space starts the timer inside Focus Mode without leaving it", async ({ page }) => {
  await openTimer(page)
  await page.getByRole("button", { name: "Focus Mode" }).click()
  const overlay = page.getByRole("dialog", { name: "Focus mode" })
  await expect(overlay).toBeVisible()
  await page.keyboard.press("Space")
  await expect(overlay).toBeVisible()
  await expect(overlay.getByRole("button", { name: "Pause" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(overlay).toBeHidden()
})

test("a first visit is not told a new version is available", async ({ page }) => {
  await openTimer(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  // Leave time for the worker to activate and claim the page
  await page.waitForTimeout(1500)
  await expect(page.getByText("A new version is available")).toHaveCount(0)
})

test("the timer page loads offline once the service worker is installed", async ({ page, context }) => {
  await openTimer(page)
  // First visit installs the worker; a reload puts the page under its control
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible()

  await context.setOffline(true)
  try {
    await page.reload()
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible()
  } finally {
    await context.setOffline(false)
  }
})
