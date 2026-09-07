import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import {
  getNextMode,
  computeRecoveredTime,
  loadCompletedSessions,
  saveCompletedSessions,
  loadTimerState,
  saveTimerState,
  clearTimerState,
} from "@/lib/timer-persistence"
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

  it("treats a non-positive threshold as 1 instead of producing NaN", () => {
    expect(getNextMode("work", 4, 0)).toBe("long_break")
    expect(getNextMode("work", 2, -3)).toBe("long_break")
  })

  it("returns short_break for zero completed sessions even at threshold", () => {
    // First-ever skip: no session was completed, so no long break is earned —
    // the bare modulo (0 % 4 === 0) must not send the user to long_break.
    expect(getNextMode("work", 0, 4)).toBe("short_break")
    expect(getNextMode("work", 0, 1)).toBe("short_break")
  })
})

describe("computeRecoveredTime", () => {
  // Pin the clock: the test computes a startTime from Date.now() and the
  // implementation reads Date.now() again — a second-boundary crossing
  // between the two made this flaky.
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("returns baseTimeRemaining when not running", () => {
    const state: PersistedTimerState = {
      mode: "work",
      isRunning: false,
      startTime: 0,
      baseTimeRemaining: 300,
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
    }
    expect(computeRecoveredTime(state)).toBe(0)
  })
})

describe("timer state persistence", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("round-trips a valid state", () => {
    const state: PersistedTimerState = {
      mode: "work",
      isRunning: true,
      startTime: 1234567890,
      baseTimeRemaining: 900,
    }
    saveTimerState(state)
    expect(loadTimerState()).toEqual(state)
  })

  it("clears and returns null for corrupt JSON", () => {
    localStorage.setItem("clovork_timer_state", "{not json")
    expect(loadTimerState()).toBeNull()
    expect(localStorage.getItem("clovork_timer_state")).toBeNull()
  })

  it("clears and returns null for schema-invalid state", () => {
    localStorage.setItem("clovork_timer_state", JSON.stringify({ mode: "nap", isRunning: "yes" }))
    expect(loadTimerState()).toBeNull()
    expect(localStorage.getItem("clovork_timer_state")).toBeNull()
  })

  it("clearTimerState removes the stored state", () => {
    saveTimerState({ mode: "work", isRunning: false, startTime: 0, baseTimeRemaining: 60 })
    clearTimerState()
    expect(loadTimerState()).toBeNull()
  })
})

describe("completed sessions persistence", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("round-trips a count", () => {
    saveCompletedSessions(7)
    expect(loadCompletedSessions()).toBe(7)
  })

  it("returns 0 when nothing is stored", () => {
    expect(loadCompletedSessions()).toBe(0)
  })

  it("clamps negative garbage to 0", () => {
    localStorage.setItem("clovork_completed_sessions", "-4")
    expect(loadCompletedSessions()).toBe(0)
  })

  it("returns 0 for non-numeric garbage", () => {
    localStorage.setItem("clovork_completed_sessions", "abc")
    expect(loadCompletedSessions()).toBe(0)
  })
})
