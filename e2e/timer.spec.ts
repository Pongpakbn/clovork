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
  await expect(page).toHaveTitle(/^\d\d:\d\d · Focus \(paused\)$/)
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

test("a session finishing past midnight in two tabs starts the new day at 1", async ({ context }) => {
  await context.clock.install({ time: new Date("2026-09-06T23:59:50") })
  await context.addInitScript(([state, sessions]) => {
    if (localStorage.getItem(sessions)) return
    localStorage.setItem("clovork_last_active_day", "2026-09-06")
    localStorage.setItem(sessions, "5")
    // Due at 00:00:05
    localStorage.setItem(state, JSON.stringify({
      mode: "work", isRunning: true, startTime: new Date("2026-09-06T23:35:05").getTime(), baseTimeRemaining: 25 * 60,
    }))
  }, [TIMER_STATE, SESSIONS])
  const a = await context.newPage()
  await openTimer(a, { running: true })
  const b = await context.newPage()
  await openTimer(b, { running: true })

  await context.clock.runFor(20_000)
  for (const tab of [a, b]) await expect(tab.getByRole("button", { name: "Start" })).toBeVisible()
  expect(await a.evaluate(k => localStorage.getItem(k), SESSIONS)).toBe("1")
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

test("music turned off stays off after a reload", async ({ page, context }) => {
  // Keep YouTube itself out of it, but notice when the app asks for its player
  let playerRequests = 0
  await context.route(/youtube(-nocookie)?\.com/, route => {
    playerRequests++
    return route.abort()
  })
  await page.addInitScript(() => {
    if (localStorage.getItem("clovork_settings")) return
    localStorage.setItem("clovork_settings", JSON.stringify({ youtubeEnabled: true, youtubeUrl: "https://youtu.be/mmmmmmmmmmm" }))
  })
  await openTimer(page)
  await expect.poll(() => playerRequests).toBeGreaterThan(0)
  await page.getByRole("button", { name: "Turn off music" }).click()

  playerRequests = 0
  await page.reload()
  await expect(page.getByText("Music is off")).toBeVisible()
  await page.waitForTimeout(1000)
  expect(playerRequests).toBe(0)

  await page.getByRole("button", { name: "Play", exact: true }).click()
  await expect.poll(() => playerRequests).toBeGreaterThan(0)
})

test("uploaded backgrounds shuffle on each mode change and survive a reload", async ({ page, context }) => {
  await context.route(/images\.unsplash\.com/, route => route.abort())
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
  const background = () => page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".fixed.inset-0.z-0 div")].map(el => el.style.backgroundImage).filter(Boolean).at(-1))
  await openTimer(page)
  await page.getByRole("button", { name: "Appearance" }).click()
  await page.getByLabel("Upload backgrounds").setInputFiles([
    { name: "one.png", mimeType: "image/png", buffer: png },
    { name: "two.png", mimeType: "image/png", buffer: png },
  ])
  await expect(page.getByRole("button", { name: "two.png", exact: true })).toBeVisible()
  // The drawer's own tile: the music player has a Shuffle button too
  await page.getByRole("dialog").getByRole("button", { name: "Shuffle" }).click()
  await page.getByRole("button", { name: "My uploads" }).click()

  await page.reload()
  await expect.poll(background).toContain("blob:")
  const first = await background()
  await page.getByRole("button", { name: "Skip" }).click()
  await expect(page.getByText("Short Break")).toBeVisible()
  await expect.poll(background).not.toBe(first)
  expect(await background()).toContain("blob:")

  // Removing one leaves the other on screen
  await page.getByRole("button", { name: "Appearance" }).click()
  await page.getByRole("button", { name: "Remove one.png" }).click()
  await expect(page.getByRole("button", { name: "Remove one.png" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Remove two.png" })).toBeVisible()
  await expect.poll(background).toContain("blob:")
})

test("rain, cafe and fireplace play their recorded loops", async ({ page }) => {
  const warnings: string[] = []
  page.on("console", m => { if (m.type() === "warning" || m.type() === "error") warnings.push(m.text()) })
  await openTimer(page)
  await page.getByRole("button", { name: "Ambient sounds" }).click()
  for (const [label, file] of [["Rain", "rain"], ["Cafe", "cafe"], ["Fireplace", "fire"]]) {
    const loaded = page.waitForResponse(r => r.url().endsWith(`/sounds/${file}.mp3`))
    await page.getByRole("button", { name: `Toggle ${label}` }).click()
    expect((await loaded).status()).toBe(200)
  }
  // Give decoding time to finish (or fail into the synth fallback, which warns)
  await page.waitForTimeout(1500)
  expect(warnings.filter(w => w.includes("sample unavailable"))).toEqual([])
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
