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

test("dragging a queue row reorders it and saves once on drop", async ({ page, context }) => {
  // Keep YouTube itself out of it: the card renders from settings alone
  await context.route(/youtube(-nocookie)?\.com/, route => route.abort())
  const queue = [
    "https://youtu.be/aaaaaaaaaaa",
    "https://youtu.be/bbbbbbbbbbb",
    "https://youtu.be/ccccccccccc",
  ]
  await page.addInitScript(q => {
    localStorage.setItem("clovork_settings", JSON.stringify({
      youtubeEnabled: true, youtubeUrl: "https://youtu.be/mmmmmmmmmmm", youtubeQueue: q,
    }))
  }, queue)
  await openTimer(page)
  await page.getByRole("button", { name: "Show queue" }).click()
  const handles = page.getByRole("button", { name: /^Reorder / })
  await expect(handles).toHaveCount(3)

  // Count settings writes from here on
  await page.evaluate(() => {
    const w = window as unknown as { __settingsWrites: number }
    w.__settingsWrites = 0
    const orig = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === "clovork_settings") w.__settingsWrites++
      return orig.call(this, k, v)
    }
  })

  // The panel expands (height 0 -> auto) and the card scales in, so the
  // handles keep moving after they appear. Measuring mid-animation puts the
  // drag target short of the real third row — wait for the layout to settle.
  let last = ""
  await expect.poll(async () => {
    const now = JSON.stringify(await handles.nth(2).boundingBox())
    const settled = now === last
    last = now
    return settled
  }, { intervals: [150] }).toBe(true)

  // Drag the first row's handle below the third row, in small steps
  const from = (await handles.nth(0).boundingBox())!
  const to = (await handles.nth(2).boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  for (let i = 1; i <= 15; i++) {
    await page.mouse.move(from.x + from.width / 2, from.y + ((to.y + to.height - from.y) * i) / 15)
  }
  await page.mouse.up()

  await expect.poll(() =>
    page.evaluate(() => JSON.parse(localStorage.getItem("clovork_settings")!).youtubeQueue[0]),
  ).toBe(queue[1])
  const writes = await page.evaluate(() => (window as unknown as { __settingsWrites: number }).__settingsWrites)
  expect(writes).toBe(1)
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
