import { describe, it, expect } from "vitest"
import { timerTheme } from "@/lib/themes"

describe("timerTheme", () => {
  it("has all required color properties", () => {
    expect(timerTheme).toHaveProperty("label")
    expect(timerTheme).toHaveProperty("digitBg")
    expect(timerTheme).toHaveProperty("digitColor")
    expect(timerTheme).toHaveProperty("divider")
    expect(timerTheme).toHaveProperty("shadow")
  })

  it("uses monochrome #101010 palette", () => {
    expect(timerTheme.digitBg).toBe("#101010")
    expect(timerTheme.digitColor).toBe("#b7b7b7")
    expect(timerTheme.divider).toBe("#101010")
  })
})
