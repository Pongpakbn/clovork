import { describe, it, expect } from "vitest"
import { getNextMode, computeRecoveredTime } from "@/lib/timer-persistence"
import type { PersistedTimerState } from "@/lib/timer-persistence"

describe("getNextMode", () => {
  it("returns short_break after work when not at long break threshold", () => {
    expect(getNextMode("work", 1, 4)).toBe("short_break")
    expect(getNextMode("work", 2, 4)).toBe("short_break")
    expect(getNextMode("work", 3, 4)).toBe("short_break")
  })

  it("returns long_break after work when at threshold", () => {
    expect(getNextMode("work", 4, 4)).toBe("long_break")
    expect(getNextMode("work", 8, 4)).toBe("long_break")
  })

  it("returns long_break with custom threshold", () => {
    expect(getNextMode("work", 3, 3)).toBe("long_break")
    expect(getNextMode("work", 2, 3)).toBe("short_break")
  })

  it("returns work after any break", () => {
    expect(getNextMode("short_break", 1, 4)).toBe("work")
    expect(getNextMode("long_break", 4, 4)).toBe("work")
  })
})

describe("computeRecoveredTime", () => {
  it("returns baseTimeRemaining when not running", () => {
    const state: PersistedTimerState = {
      mode: "work",
      isRunning: false,
      startTime: 0,
      baseTimeRemaining: 300,
      currentSessionId: null,
      linkedTaskId: null,
      linkedTagId: null,
      completedSessions: 0,
    }
    expect(computeRecoveredTime(state)).toBe(300)
  })

  it("returns remaining time accounting for elapsed seconds", () => {
    const now = Date.now()
    const state: PersistedTimerState = {
      mode: "work",
      isRunning: true,
      startTime: now - 60_000, // started 60s ago
      baseTimeRemaining: 300,
      currentSessionId: null,
      linkedTaskId: null,
      linkedTagId: null,
      completedSessions: 0,
    }
    expect(computeRecoveredTime(state)).toBe(240)
  })

  it("returns 0 when more time has elapsed than remaining", () => {
    const now = Date.now()
    const state: PersistedTimerState = {
      mode: "work",
      isRunning: true,
      startTime: now - 600_000, // started 600s ago
      baseTimeRemaining: 300,
      currentSessionId: null,
      linkedTaskId: null,
      linkedTagId: null,
      completedSessions: 0,
    }
    expect(computeRecoveredTime(state)).toBe(0)
  })
})
