import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { cleanup, renderHook, act } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useTimer } from "@/hooks/use-timer"
import { KEYS } from "@/lib/store/storage"
import { parseTimerState } from "@/lib/timer-persistence"

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
}

// jsdom exposes visibilityState as a prototype getter — shadow it with an own
// property per test and delete it afterwards.
function setVisibility(value: string) {
  Object.defineProperty(document, "visibilityState", { configurable: true, value })
}
function resetVisibility() {
  delete (document as unknown as Record<string, unknown>).visibilityState
}

describe("useTimer tab-hide persistence", () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    resetVisibility()
  })

  it("writes a running snapshot on visibilitychange → hidden", () => {
    const { result, unmount } = renderHook(() => useTimer(), { wrapper: makeWrapper() })

    act(() => { result.current.start() })
    expect(result.current.isRunning).toBe(true)
    const startedAt = parseTimerState(localStorage.getItem(KEYS.timerState))!.startTime

    // Wipe the key so the only way it comes back is the hide handler
    localStorage.removeItem(KEYS.timerState)
    setVisibility("hidden")
    act(() => { document.dispatchEvent(new Event("visibilitychange")) })

    const saved = parseTimerState(localStorage.getItem(KEYS.timerState))
    expect(saved).not.toBeNull()
    expect(saved!.isRunning).toBe(true)
    expect(saved!.mode).toBe("work")
    expect(saved!.startTime).toBe(startedAt)
    expect(saved!.baseTimeRemaining).toBeGreaterThan(0)

    unmount()
  })

  it("writes nothing when the timer isn't running", () => {
    const { unmount } = renderHook(() => useTimer(), { wrapper: makeWrapper() })

    setVisibility("hidden")
    act(() => { document.dispatchEvent(new Event("visibilitychange")) })
    expect(localStorage.getItem(KEYS.timerState)).toBeNull()

    unmount()
  })

  it("adopts another tab's snapshot via the storage event", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })

    const incoming = {
      mode: "short_break",
      isRunning: true,
      startTime: Date.now() - 10_000,
      baseTimeRemaining: 300,
    }
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: KEYS.timerState,
          newValue: JSON.stringify(incoming),
        })
      )
    })

    expect(result.current.mode).toBe("short_break")
    expect(result.current.isRunning).toBe(true)
    // Remaining time is derived from the adopted run's anchor, not the base
    expect(result.current.timeRemaining).toBe(290)

    // A cleared key (reset/completion elsewhere) is not adoptable
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: KEYS.timerState, newValue: null })
      )
    })
    expect(result.current.mode).toBe("short_break")
  })
})

describe("useTimer cross-tab stop (reset / skip)", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  // Relay what one tab wrote to the other, as the browser would.
  function relay() {
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: KEYS.timerState,
        newValue: localStorage.getItem(KEYS.timerState),
      })
    )
  }

  it("reset writes a fresh stopped snapshot that stops another tab's run", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => { result.current.start() })
    act(() => { result.current.reset() })

    const saved = parseTimerState(localStorage.getItem(KEYS.timerState))
    expect(saved).toMatchObject({ mode: "work", isRunning: false, fresh: true })

    // The other tab, mid-run, adopts the stop
    const other = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", {
        key: KEYS.timerState,
        newValue: JSON.stringify({ mode: "work", isRunning: true, startTime: Date.now() - 60_000, baseTimeRemaining: 1500 }),
      }))
    })
    expect(other.result.current.isRunning).toBe(true)
    act(() => { relay() })
    expect(other.result.current.isRunning).toBe(false)
    expect(other.result.current.timeRemaining).toBe(25 * 60)
  })

  it("skip moves another tab to the next mode at its full length", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    const other = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => { result.current.start() })
    act(() => { relay() })
    expect(other.result.current.isRunning).toBe(true)

    act(() => { result.current.skip() })
    act(() => { relay() })
    expect(other.result.current.mode).toBe("short_break")
    expect(other.result.current.isRunning).toBe(false)
    expect(other.result.current.timeRemaining).toBe(5 * 60)
  })

  it("skipping starts the next mode at full length, not a carried-over remainder", () => {
    localStorage.setItem(KEYS.timerState, JSON.stringify({
      mode: "short_break", isRunning: false, startTime: 0, baseTimeRemaining: 120,
    }))
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    expect(result.current.timeRemaining).toBe(120)
    act(() => { result.current.skip() })
    expect(result.current.mode).toBe("work")
    expect(result.current.timeRemaining).toBe(25 * 60)
  })

  it("choosing a mode stops the run at the new mode's full length, without moving the long-break cycle", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => { result.current.start() })
    act(() => { result.current.setMode("long_break") })
    expect(result.current.mode).toBe("long_break")
    expect(result.current.isRunning).toBe(false)
    expect(result.current.timeRemaining).toBe(15 * 60)
    expect(localStorage.getItem(KEYS.skippedSessions)).toBe("0")

    act(() => { result.current.setMode("work") })
    expect(result.current.timeRemaining).toBe(25 * 60)
  })

  it("a fresh snapshot reloads at the current settings' duration", () => {
    localStorage.setItem(KEYS.timerState, JSON.stringify({
      mode: "work", isRunning: false, startTime: 0, baseTimeRemaining: 600, fresh: true,
    }))
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    expect(result.current.timeRemaining).toBe(25 * 60)
  })
})

describe("useTimer restored run", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("counts a run restored after reload once when it finishes in the page", () => {
    localStorage.setItem(KEYS.timerState, JSON.stringify({
      mode: "work", isRunning: true, startTime: Date.now() - (25 * 60 - 2) * 1000, baseTimeRemaining: 25 * 60,
    }))
    const { result, rerender } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    expect(result.current.isRunning).toBe(true)
    act(() => { vi.advanceTimersByTime(3000) })
    rerender()
    act(() => { vi.advanceTimersByTime(1000) })
    expect(result.current.mode).toBe("short_break")
    expect(result.current.completedSessions).toBe(1)
    expect(localStorage.getItem(KEYS.completedSessions)).toBe("1")
  })
})

describe("useTimer in two tabs", () => {
  // Two hooks on one localStorage stand in for two tabs sharing a run.
  const openTab = () => renderHook(() => useTimer(), { wrapper: makeWrapper() }).result
  const saveRun = (startTime: number) =>
    localStorage.setItem(KEYS.timerState, JSON.stringify({ mode: "work", isRunning: true, startTime, baseTimeRemaining: 25 * 60 }))
  const startedSecondsBeforeEnd = (seconds: number) => Date.now() - (25 * 60 - seconds) * 1000

  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-09-06T23:59:58"))
    localStorage.setItem(KEYS.lastActiveDay, "2026-09-06")
    localStorage.setItem(KEYS.completedSessions, "5")
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("a run finishing past midnight starts the new day at 1 in both", () => {
    saveRun(startedSecondsBeforeEnd(4))
    const a = openTab()
    const b = openTab()
    act(() => { vi.advanceTimersByTime(5000) })
    expect(localStorage.getItem(KEYS.completedSessions)).toBe("1")
    expect(a.current.completedSessions).toBe(1)
    expect(b.current.completedSessions).toBe(1)
  })

  it("the same run auto-started a moment apart in each tab counts once", () => {
    vi.setSystemTime(new Date("2026-09-06T12:00:00"))
    saveRun(startedSecondsBeforeEnd(4))
    openTab()
    saveRun(startedSecondsBeforeEnd(4) + 400)
    openTab()
    act(() => { vi.advanceTimersByTime(6000) })
    expect(localStorage.getItem(KEYS.completedSessions)).toBe("6")
  })

  it("a tab with an old count adds to the shared one instead of overwriting it", () => {
    vi.setSystemTime(new Date("2026-09-06T12:00:00"))
    saveRun(startedSecondsBeforeEnd(4))
    const tab = openTab()
    localStorage.setItem(KEYS.completedSessions, "7") // another tab finished more in the meantime
    act(() => { vi.advanceTimersByTime(5000) })
    expect(localStorage.getItem(KEYS.completedSessions)).toBe("8")
    expect(tab.current.completedSessions).toBe(8)
  })

  it("skipping after another tab rolled the day over ignores yesterday's count", () => {
    localStorage.setItem(KEYS.completedSessions, "3")
    const tab = openTab()
    vi.setSystemTime(new Date("2026-09-07T00:01:00"))
    localStorage.setItem(KEYS.lastActiveDay, "2026-09-07")
    localStorage.setItem(KEYS.completedSessions, "0")
    act(() => { tab.current.skip() })
    expect(tab.current.mode).toBe("short_break") // 3 + 1 would have been a long break
  })
})

describe("useTimer today's count", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 10, 23, 59, 58))
    localStorage.setItem(KEYS.lastActiveDay, "2026-11-10")
    localStorage.setItem(KEYS.completedSessions, "3")
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it("resets the displayed count at midnight without a reload or a new session", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    expect(result.current.completedSessions).toBe(3)
    act(() => { vi.advanceTimersByTime(3000) })
    expect(result.current.completedSessions).toBe(0)
    expect(localStorage.getItem(KEYS.completedSessions)).toBe("0")
  })

  it("refreshes the day when returning after the browser slept past midnight", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    vi.setSystemTime(new Date(2026, 10, 11, 8))
    act(() => { window.dispatchEvent(new Event("focus")) })
    expect(result.current.completedSessions).toBe(0)
  })

  it("preserves today's completed rounds after reset and reload", () => {
    const first = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => { first.result.current.reset() })
    expect(first.result.current.completedSessions).toBe(3)
    first.unmount()
    const second = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    expect(second.result.current.completedSessions).toBe(3)
  })
})

describe("useTimer auto-start after a break", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    localStorage.setItem(KEYS.settings, JSON.stringify({ autoStartTimer: true }))
    // A short break with 2 seconds left
    localStorage.setItem(KEYS.timerState, JSON.stringify({
      mode: "short_break", isRunning: true, startTime: Date.now() - (5 * 60 - 2) * 1000, baseTimeRemaining: 5 * 60,
    }))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    [false, true],  // nothing took over → auto-start runs
    [true, false],  // breathing took over → it starts the session itself
  ])("onBreakComplete returning %s → running afterwards: %s", async (handoff, runningAfter) => {
    const onBreakComplete = vi.fn(() => handoff)
    const { result } = renderHook(() => useTimer({ onBreakComplete }), { wrapper: makeWrapper() })
    // Small steps, each its own act(): one long advance would hold React's
    // re-render until the end, so the 300ms auto-start would fire against a
    // stale start() — browsers render between those timers.
    for (let i = 0; i < 8; i++) {
      await act(async () => { await vi.advanceTimersByTimeAsync(500) })
    }
    expect(onBreakComplete).toHaveBeenCalledTimes(1)
    expect(result.current.mode).toBe("work")
    expect(result.current.isRunning).toBe(runningAfter)
  })
})

describe("useTimer start() and notification permission", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("never prompts for notification permission when Start is pressed", () => {
    const requestPermission = vi.fn().mockResolvedValue("granted")
    class FakeNotification {
      static permission: NotificationPermission = "default"
      static requestPermission = requestPermission
    }
    vi.stubGlobal("Notification", FakeNotification)
    try {
      const { result, unmount } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
      act(() => { result.current.start() })
      expect(result.current.isRunning).toBe(true)
      expect(requestPermission).not.toHaveBeenCalled()
      unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe("useTimer skip and the long-break cycle", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("skipping the 4th focus session lands on the long break", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    const modes: string[] = []
    for (let i = 0; i < 8; i++) {
      act(() => { result.current.skip() })
      modes.push(result.current.mode)
    }
    expect(modes).toEqual([
      "short_break", "work", "short_break", "work",
      "short_break", "work", "long_break", "work",
    ])
  })

  it("skips never count as completed sessions", () => {
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => { result.current.skip() })
    act(() => { result.current.skip() })
    expect(result.current.completedSessions).toBe(0)
  })

  it("skipped and completed sessions add up toward the long break", () => {
    // 3 finished earlier today: skipping the next focus is the 4th of the cycle
    localStorage.setItem(KEYS.completedSessions, "3")
    const d = new Date()
    localStorage.setItem(
      KEYS.lastActiveDay,
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
    )
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => { result.current.skip() })
    expect(result.current.mode).toBe("long_break")
  })

  it("the skip count resets on a new day", () => {
    localStorage.setItem(KEYS.skippedSessions, "3")
    localStorage.setItem(KEYS.lastActiveDay, "2000-01-01")
    const { result } = renderHook(() => useTimer(), { wrapper: makeWrapper() })
    act(() => { result.current.skip() })
    expect(result.current.mode).toBe("short_break")
  })
})
