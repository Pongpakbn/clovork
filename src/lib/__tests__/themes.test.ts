import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { getSeasonalTheme, timerThemes, type TimerTheme } from "@/lib/themes"

describe("getSeasonalTheme", () => {
  it("returns a valid non-seasonal theme", () => {
    const theme = getSeasonalTheme()
    expect(["default", "midnight", "sakura", "forest", "ocean", "sunset"]).toContain(theme)
  })

  it("returns sakura for spring months (Mar-May)", () => {
    vi.useFakeTimers()
    // April 15
    vi.setSystemTime(new Date("2025-04-15"))
    expect(getSeasonalTheme()).toBe("sakura")
    vi.useRealTimers()
  })

  it("returns forest for summer months (Jun-Aug)", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2025-07-20"))
    expect(getSeasonalTheme()).toBe("forest")
    vi.useRealTimers()
  })

  it("returns sunset for autumn months (Sep-Nov)", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2025-10-10"))
    expect(getSeasonalTheme()).toBe("sunset")
    vi.useRealTimers()
  })

  it("returns midnight for winter months (Dec-Feb)", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2025-12-25"))
    expect(getSeasonalTheme()).toBe("midnight")
    vi.useRealTimers()
  })
})

describe("timerThemes", () => {
  const expectedThemes: TimerTheme[] = [
    "default", "midnight", "sakura", "forest", "ocean", "sunset", "seasonal",
  ]

  it("contains all expected theme keys", () => {
    expectedThemes.forEach(key => {
      expect(timerThemes[key]).toBeDefined()
    })
  })

  it("each theme has all required color properties", () => {
    const requiredKeys = [
      "circle", "circleBg", "bgGradient", "accent", "label",
      "digitBg", "digitColor", "divider", "flipCardBg", "sheen", "shadow",
    ]
    expectedThemes.forEach(key => {
      requiredKeys.forEach(prop => {
        expect(timerThemes[key as TimerTheme], `theme "${key}" missing "${prop}"`).toHaveProperty(prop)
      })
    })
  })
})
