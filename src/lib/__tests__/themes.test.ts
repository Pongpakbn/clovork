import { describe, it, expect } from "vitest"
import { TIMER_THEMES, getTimerTheme } from "@/lib/themes"

describe("TIMER_THEMES", () => {
  it("has all 7 themes defined", () => {
    const keys = Object.keys(TIMER_THEMES)
    expect(keys).toHaveLength(7)
    expect(keys).toContain("default")
    expect(keys).toContain("midnight")
    expect(keys).toContain("sakura")
    expect(keys).toContain("forest")
    expect(keys).toContain("ocean")
    expect(keys).toContain("sunset")
    expect(keys).toContain("seasonal")
  })

  it("each theme has required color properties", () => {
    for (const [, theme] of Object.entries(TIMER_THEMES)) {
      expect(theme).toHaveProperty("label")
      expect(theme).toHaveProperty("digitBg")
      expect(theme).toHaveProperty("digitColor")
      expect(theme).toHaveProperty("divider")
      expect(theme).toHaveProperty("shadow")
      expect(theme).toHaveProperty("progress")
      expect(theme).toHaveProperty("name")
      expect(theme).toHaveProperty("emoji")
    }
  })

  it("default theme uses monochrome #101010 palette", () => {
    expect(TIMER_THEMES.default.digitBg).toBe("#101010")
    expect(TIMER_THEMES.default.digitColor).toBe("#b7b7b7")
    expect(TIMER_THEMES.default.divider).toBe("#101010")
  })

  it("each theme has a non-default progress accent", () => {
    for (const [, theme] of Object.entries(TIMER_THEMES)) {
      expect(theme.progress).toBeTruthy()
    }
    // Default follows the app accent; the rest carry their own hue.
    expect(TIMER_THEMES.default.progress).toBe("hsl(var(--primary))")
    expect(TIMER_THEMES.sakura.progress).not.toBe(TIMER_THEMES.forest.progress)
  })
})

describe("getTimerTheme", () => {
  it("returns theme colors for a valid type", () => {
    const theme = getTimerTheme("ocean")
    expect(theme.digitBg).toBe("#0a1520")
    expect(theme).not.toHaveProperty("name")
    expect(theme).not.toHaveProperty("emoji")
  })
})
