import { test, expect, type BrowserContext, type Page } from "@playwright/test"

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

test("clicking the mode name picks another mode, on the page and in Focus Mode", async ({ page }) => {
  await openTimer(page)
  await page.getByRole("button", { name: "Start" }).click()
  await page.getByRole("button", { name: "Focus Time" }).click()
  await page.getByRole("dialog", { name: "Timer mode" }).getByRole("button", { name: "Long Break" }).click()
  await expect(page.getByText("15:00")).toBeVisible()
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible()

  await page.getByRole("button", { name: "Focus Mode" }).click()
  const focusMode = page.getByRole("dialog", { name: "Focus mode" })
  const picker = page.getByRole("dialog", { name: "Timer mode" })
  await focusMode.getByRole("button", { name: "Long Break" }).click()
  await expect(picker).toBeVisible()
  // Escape closes the picker, not Focus Mode underneath it
  await page.keyboard.press("Escape")
  await expect(picker).toHaveCount(0)
  await expect(focusMode).toBeVisible()

  await focusMode.getByRole("button", { name: "Long Break" }).click()
  await picker.getByRole("button", { name: "Focus Time" }).click()
  await expect(focusMode.getByText("25:00")).toBeVisible()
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
  await expect(page.getByText(/Today: .* focus sessions? completed/)).toHaveText(`Today: ${after} focus ${after === 1 ? "session" : "sessions"} completed`)
  await page.reload()
  await expect(page.getByText(/Today: .* focus sessions? completed/)).toHaveText(`Today: ${after} focus ${after === 1 ? "session" : "sessions"} completed`)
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

test("Alert Sound lives in the Timer drawer, not Appearance", async ({ page }) => {
  await openTimer(page)
  await page.getByRole("button", { name: "Timer", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Alert Sound", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Close", exact: true }).click()
  await page.getByRole("button", { name: "Appearance", exact: true }).click()
  await expect(page.getByRole("button", { name: "Circle", exact: true })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Alert Sound", exact: true })).toHaveCount(0)
})

test("Focus Mode follows the chosen face and keeps today's count", async ({ page }) => {
  await openTimer(page)
  const today = await page.getByText(/Today: .* focus sessions? completed/).innerText()
  const overlay = page.getByRole("dialog", { name: "Focus mode" })
  for (const style of ["Circle", "Flip"]) {
    await page.getByRole("button", { name: "Appearance", exact: true }).click()
    await page.getByRole("button", { name: style, exact: true }).click()
    await page.getByRole("button", { name: "Close", exact: true }).click()
    await page.getByRole("button", { name: "Focus Mode", exact: true }).click()
    await expect(overlay).toBeVisible()
    await expect(overlay.getByText(today)).toBeVisible()
    // Only the circle face carries a role=status readout of the time
    await expect(overlay.getByRole("status").filter({ hasText: /remaining/ })).toHaveCount(style === "Circle" ? 1 : 0)
    await page.keyboard.press("Escape")
  }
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

test("breathing guides each phase, pauses, resets and fits phone screens", async ({ page }) => {
  await openTimer(page)
  await page.getByRole("button", { name: "Breathing", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "A moment to reset." })
  await expect(dialog.getByRole("button", { name: "Begin breathing" })).toBeVisible()
  for (const size of [{ width: 375, height: 667 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(size)
    // The dialog's max-height animates to the new viewport — check once it settles
    await expect.poll(async () => {
      const box = (await dialog.boundingBox())!
      return box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height
    }).toBe(true)
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await dialog.getByRole("button", { name: "Sound cues" }).click()
  await dialog.getByRole("button", { name: "Begin breathing" }).click()
  await expect(dialog.getByRole("status")).toHaveText("Breathe in")
  await expect(dialog.getByRole("status")).toHaveText("Hold gently", { timeout: 6000 })
  await dialog.getByRole("button", { name: "Pause", exact: true }).click()
  await expect(dialog.getByRole("status")).toHaveText("Paused")
  await dialog.getByRole("button", { name: "Resume" }).click()
  await expect(dialog.getByRole("status")).toHaveText("Hold gently")
  await dialog.getByRole("button", { name: "Reset breathing" }).click()
  await expect(dialog.getByRole("status")).toHaveText("Ready when you are")
  await dialog.getByRole("button", { name: "Close", exact: true }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole("button", { name: "Breathing", exact: true }).click()
  await expect(dialog.getByRole("button", { name: "Begin breathing" })).toBeVisible()
})

// A break about to end, with the breathing exercise set to follow it
async function breakEndingSoon(context: BrowserContext, seconds: number, settings = {}) {
  await context.addInitScript(([state, seconds, settings]) => {
    localStorage.setItem("clovork_settings", JSON.stringify({ autoBreathingAfterBreak: true, ...settings }))
    localStorage.setItem(state, JSON.stringify({
      mode: "short_break", isRunning: true, startTime: Date.now(), baseTimeRemaining: seconds,
    }))
  }, [TIMER_STATE, seconds, settings] as const)
}

test("breathing opened over Focus Mode keeps its own Tab and Escape", async ({ page, context }) => {
  await breakEndingSoon(context, 3)
  await openTimer(page, { running: true })
  await page.getByRole("button", { name: "Focus Mode" }).click()
  const breathing = page.getByRole("dialog", { name: "A moment to reset." })
  await breathing.getByRole("button", { name: "Begin breathing" }).focus()
  await page.keyboard.press("Tab")
  await expect(breathing.getByRole("button", { name: "Sound cues" })).toBeFocused()

  await page.keyboard.press("Escape")
  await expect(breathing).toHaveCount(0)
  await expect(page.getByRole("dialog", { name: "Focus mode" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog", { name: "Focus mode" })).toHaveCount(0)
})

test("a break ending during a breathing exercise keeps that one, and closing it auto-starts", async ({ page, context }) => {
  await breakEndingSoon(context, 4, { autoStartTimer: true })
  await openTimer(page, { running: true })
  await page.getByRole("button", { name: "Breathing" }).click()
  await page.getByRole("button", { name: "Begin breathing" }).click()
  await expect(page.getByText("Break complete! Time to work.")).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(1)
  await expect(page.getByText("Round 1 of 4")).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible()
  await expect(page).toHaveTitle(/Focus$/)
})

for (const [width, height] of [[1366, 640], [375, 667]]) {
  test(`today's count stays clear of the bottom bar at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openTimer(page)
    // Playwright only clicks what isn't covered by something else
    await page.getByText(/focus sessions completed/).click({ trial: true, timeout: 3000 })
    await page.getByRole("button", { name: "Skip" }).click({ trial: true, timeout: 3000 })
  })
}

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

  // Removing the last one keeps it up until another can load — here none can
  await page.getByRole("button", { name: "Remove two.png" }).click()
  await expect(page.getByRole("button", { name: "Remove two.png" })).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(await background()).toContain("blob:")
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
  // Opened once online, the breathing cat is kept for later
  await page.getByRole("button", { name: "Breathing" }).click()
  await expect.poll(() => page.evaluate(async () => !!(await caches.match("/breathing/torso.webp")))).toBe(true)

  await context.setOffline(true)
  try {
    await page.reload()
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible()
  } finally {
    await context.setOffline(false)
  }
})
