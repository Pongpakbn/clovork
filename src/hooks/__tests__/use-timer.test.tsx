import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { renderHook, act } from "@testing-library/react"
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
