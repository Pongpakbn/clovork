import { describe, it, expect } from "vitest"
import { tabTitleFor, BASE_TITLE } from "@/lib/tab-title"

describe("tabTitleFor", () => {
  it("shows the countdown and mode label while running", () => {
    expect(tabTitleFor(1452, 1500, "work", true)).toBe("24:12 · Focus")
    expect(tabTitleFor(300, 300, "short_break", true)).toBe("05:00 · Short Break")
    expect(tabTitleFor(1200, 1200, "long_break", true)).toBe("20:00 · Long Break")
  })

  it("marks a paused mid-session timer without losing the time", () => {
    expect(tabTitleFor(1452, 1500, "work", false)).toBe("24:12 · Focus (paused)")
  })

  it("falls back to the base title when idle at full duration", () => {
    expect(tabTitleFor(1500, 1500, "work", false)).toBe(BASE_TITLE)
    expect(tabTitleFor(300, 300, "short_break", false)).toBe(BASE_TITLE)
  })

  it("formats hour-long durations as minutes, matching the on-screen clock", () => {
    expect(tabTitleFor(3661, 3600, "work", true)).toBe("61:01 · Focus")
  })
})
