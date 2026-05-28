import { describe, it, expect } from "vitest"
import { updateSettingsSchema } from "@/lib/validators/settings"

describe("updateSettingsSchema", () => {
  it("accepts an empty object (partial update)", () => {
    const result = updateSettingsSchema.safeParse({})
    expect(result.success).toBe(true)
  })

  it("accepts valid timer durations", () => {
    const result = updateSettingsSchema.safeParse({
      workDuration: 30,
      shortBreakDuration: 10,
      longBreakDuration: 20,
    })
    expect(result.success).toBe(true)
  })

  it("rejects workDuration > 120", () => {
    const result = updateSettingsSchema.safeParse({ workDuration: 150 })
    expect(result.success).toBe(false)
  })

  it("rejects workDuration < 1", () => {
    const result = updateSettingsSchema.safeParse({ workDuration: 0 })
    expect(result.success).toBe(false)
  })

  it("accepts valid timerTheme values", () => {
    for (const timerTheme of ["default", "midnight", "sakura", "forest", "ocean", "sunset", "seasonal"] as const) {
      const result = updateSettingsSchema.safeParse({ timerTheme })
      expect(result.success).toBe(true)
    }
  })

  it("rejects invalid timerTheme", () => {
    const result = updateSettingsSchema.safeParse({ timerTheme: "neon" })
    expect(result.success).toBe(false)
  })

  it("accepts valid sound volumes (0-100)", () => {
    const result = updateSettingsSchema.safeParse({
      rainVolume: 0,
      cafeVolume: 50,
      fireVolume: 100,
      lofiVolume: 75,
    })
    expect(result.success).toBe(true)
  })

  it("rejects volume > 100", () => {
    const result = updateSettingsSchema.safeParse({ rainVolume: 101 })
    expect(result.success).toBe(false)
  })

  it("accepts valid alarm sounds", () => {
    for (const alarm of ["chime", "bell", "ding", "gong", "whistle"] as const) {
      const result = updateSettingsSchema.safeParse({ alarmSound: alarm })
      expect(result.success).toBe(true)
    }
  })

  it("rejects invalid alarm sound", () => {
    const result = updateSettingsSchema.safeParse({ alarmSound: "siren" })
    expect(result.success).toBe(false)
  })

  it("accepts boolean flags", () => {
    const result = updateSettingsSchema.safeParse({
      lofiEnabled: true,
      rainEnabled: false,
      autoStartTimer: true,
      notificationsEnabled: false,
    })
    expect(result.success).toBe(true)
  })

  it("accepts nullable customBackgroundUrl", () => {
    expect(updateSettingsSchema.safeParse({ customBackgroundUrl: null }).success).toBe(true)
    expect(updateSettingsSchema.safeParse({ customBackgroundUrl: "https://example.com/bg.jpg" }).success).toBe(true)
  })

  it("accepts valid clock formats", () => {
    expect(updateSettingsSchema.safeParse({ clockFormat: "12h" }).success).toBe(true)
    expect(updateSettingsSchema.safeParse({ clockFormat: "24h" }).success).toBe(true)
  })

  it("rejects invalid clock format", () => {
    expect(updateSettingsSchema.safeParse({ clockFormat: "48h" }).success).toBe(false)
  })

  it("rejects dailyPomodoroGoal > 20", () => {
    expect(updateSettingsSchema.safeParse({ dailyPomodoroGoal: 25 }).success).toBe(false)
  })

  it("rejects weeklyPomodoroGoal > 200", () => {
    expect(updateSettingsSchema.safeParse({ weeklyPomodoroGoal: 300 }).success).toBe(false)
  })
})
