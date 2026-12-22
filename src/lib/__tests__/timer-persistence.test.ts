import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import {
  getNextMode,
  computeRecoveredTime,
  loadCompletedSessions,
  loadTimerState,
  saveTimerState,
  clearTimerState,
  recordCompletedSession,
  claimCompletion,
} from "@/lib/timer-persistence"
import type { PersistedTimerState } from "@/lib/timer-persistence"

// A count already stored for the (faked) current day
function storeCount(count: number) {
  loadCompletedSessions() // stamps the day
  localStorage.setItem("clovork_completed_sessions", String(count))
}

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
  // The counter is day-stamped — pin the clock so same-day / rollover
  // behaviour is deterministic.
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-09-07T12:00:00"))
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("round-trips a count within the same day", () => {
    storeCount(7)
    expect(loadCompletedSessions()).toBe(7)
  })

  it("returns 0 when nothing is stored", () => {
    expect(loadCompletedSessions()).toBe(0)
  })

  it("resets to 0 when the day rolls over", () => {
    storeCount(6)
    vi.setSystemTime(new Date("2026-09-08T08:00:00"))
    expect(loadCompletedSessions()).toBe(0)
    expect(localStorage.getItem("clovork_completed_sessions")).toBe("0")
    expect(localStorage.getItem("clovork_last_active_day")).toBe("2026-09-08")
  })

  it("keeps counting across same-day loads", () => {
    storeCount(2)
    vi.setSystemTime(new Date("2026-09-07T20:00:00"))
    expect(loadCompletedSessions()).toBe(2)
  })

  it("clamps negative garbage to 0", () => {
    storeCount(3) // stamps the day so the parse path is reached
    localStorage.setItem("clovork_completed_sessions", "-4")
    expect(loadCompletedSessions()).toBe(0)
  })

  it("returns 0 for non-numeric garbage", () => {
    storeCount(3)
    localStorage.setItem("clovork_completed_sessions", "abc")
    expect(loadCompletedSessions()).toBe(0)
  })
})

describe("day rollover", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-09-07T12:00:00"))
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("treats a garbage day stamp as a new day", () => {
    localStorage.setItem("clovork_last_active_day", "garbage")
    localStorage.setItem("clovork_completed_sessions", "3")
    expect(loadCompletedSessions(3)).toBe(0)
  })

  it("falls back to the tab's own count when storage throws", () => {
    const spy = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
      throw new Error("storage blocked")
    })
    try {
      expect(loadCompletedSessions(4)).toBe(4)
      expect(recordCompletedSession(Date.now(), 4)).toBe(5)
    } finally {
      spy.mockRestore()
    }
  })
})

describe("recordCompletedSession", () => {
  const NOON = new Date("2026-09-07T12:00:00").getTime()
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOON)
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("counts one session once, even when tabs disagree by a moment about its end", () => {
    expect(recordCompletedSession(NOON, 0)).toBe(1)
    expect(recordCompletedSession(NOON, 0)).toBe(1)
    expect(recordCompletedSession(NOON + 400, 0)).toBe(1)
  })

  it("counts back-to-back sessions of the shortest length separately", () => {
    expect(recordCompletedSession(NOON, 0)).toBe(1)
    expect(recordCompletedSession(NOON + 60_000, 1)).toBe(2)
  })

  it("always counts a session whose end is unknown", () => {
    expect(recordCompletedSession(0, 0)).toBe(1)
    expect(recordCompletedSession(0, 1)).toBe(2)
  })

  // Tabs can live in separate processes, where one tab's writes reach the other one at a time. So
  // replay the first tab's writes and let the second tab finish after each of them in turn.
  it.each([
    ["during the day", "2026-09-07", 4],
    ["just past midnight", "2026-09-06", 1],
  ])("agrees on the count however much of the other tab's writes has arrived: %s", (_name, storedDay, expected) => {
    const storeStart = () => {
      localStorage.clear()
      localStorage.setItem("clovork_last_active_day", storedDay)
      localStorage.setItem("clovork_completed_sessions", "3")
    }
    storeStart()
    const setItem = vi.spyOn(localStorage, "setItem")
    recordCompletedSession(NOON, 3)
    const writes = setItem.mock.calls.map(([key, value]) => [key, value] as const)
    setItem.mockRestore()
    expect(writes.length).toBeGreaterThan(1)

    for (let arrived = 0; arrived <= writes.length; arrived++) {
      storeStart()
      writes.slice(0, arrived).forEach(([key, value]) => localStorage.setItem(key, value))
      expect(recordCompletedSession(NOON, 3)).toBe(expected)
      writes.slice(arrived).forEach(([key, value]) => localStorage.setItem(key, value))
      expect(loadCompletedSessions()).toBe(expected)
    }
  })

  it("leaves the new day at 0 when the other tab counted the session just before midnight", () => {
    const end = new Date("2026-09-07T23:59:59").getTime()
    vi.setSystemTime(end)
    storeCount(5)
    expect(recordCompletedSession(end, 5)).toBe(6)
    vi.setSystemTime(end + 2000)
    expect(recordCompletedSession(end, 5)).toBe(0)
  })
})

describe("claimCompletion (two-tab alarm dedupe)", () => {
  beforeEach(() => { localStorage.clear() })

  it("lets the first tab win and silences the second for the same run", async () => {
    expect(await claimCompletion("work", 1000)).toBe(true)
    expect(await claimCompletion("work", 1000)).toBe(false)
  })

  it("treats a different run (new start time or mode) as a fresh claim", async () => {
    expect(await claimCompletion("work", 1000)).toBe(true)
    expect(await claimCompletion("work", 2000)).toBe(true)
    expect(await claimCompletion("short_break", 2000)).toBe(true)
  })

  it("always wins when the run has no start time to identify it", async () => {
    expect(await claimCompletion("work", 0)).toBe(true)
    expect(await claimCompletion("work", 0)).toBe(true)
  })

  it("serialises simultaneous claims through navigator.locks", async () => {
    let chain: Promise<unknown> = Promise.resolve()
    const locks = {
      request: (_name: string, cb: () => Promise<boolean>) => {
        const next = chain.then(cb)
        chain = next.catch(() => {})
        return next
      },
    }
    vi.stubGlobal("navigator", { ...navigator, locks })
    try {
      const results = await Promise.all([claimCompletion("work", 5), claimCompletion("work", 5)])
      expect(results.filter(Boolean)).toHaveLength(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
