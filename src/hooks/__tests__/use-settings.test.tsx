import { describe, it, expect, beforeEach, vi } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useSettings } from "@/hooks/use-settings"
import { KEYS } from "@/lib/store/storage"

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
}

describe("useSettings debounced-write flush on unmount", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("flushes a pending sound-volume write when the component unmounts mid-debounce", () => {
    const { result, unmount } = renderHook(() => useSettings(), { wrapper: makeWrapper() })

    act(() => { result.current.setSoundVolume("rain", 42) })
    // Debounce window — nothing written yet
    const before = localStorage.getItem(KEYS.settings)
    expect(before === null || JSON.parse(before).rainVolume === undefined).toBe(true)

    // Closing the settings drawer unmounts the hook before the 500ms timer
    // fires — the pending value must still land in storage
    unmount()
    expect(JSON.parse(localStorage.getItem(KEYS.settings)!).rainVolume).toBe(42)
  })

  it("flushes a pending duration group as one patch on unmount", () => {
    const { result, unmount } = renderHook(() => useSettings(), { wrapper: makeWrapper() })

    act(() => {
      result.current.setDurationValues({ workDuration: 45, shortBreakDuration: 8 })
    })

    unmount()
    const saved = JSON.parse(localStorage.getItem(KEYS.settings)!)
    expect(saved.workDuration).toBe(45)
    expect(saved.shortBreakDuration).toBe(8)
  })

  it("writes through normally when the debounce completes (no unmount)", () => {
    vi.useFakeTimers()
    try {
      const { result } = renderHook(() => useSettings(), { wrapper: makeWrapper() })
      act(() => { result.current.setSoundVolume("fire", 30) })
      expect(localStorage.getItem(KEYS.settings)).toBeNull()
      act(() => { vi.advanceTimersByTime(600) })
      expect(JSON.parse(localStorage.getItem(KEYS.settings)!).fireVolume).toBe(30)
    } finally {
      vi.useRealTimers()
    }
  })
})
