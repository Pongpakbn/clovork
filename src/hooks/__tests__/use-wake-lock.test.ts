import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useWakeLock } from "@/hooks/use-wake-lock"

class FakeSentinel extends EventTarget {
  released = false
  release = vi.fn(async () => {
    this.released = true
    this.dispatchEvent(new Event("release"))
  })
}

let sentinels: FakeSentinel[]
const request = vi.fn(async () => {
  const s = new FakeSentinel()
  sentinels.push(s)
  return s
})

function setVisibility(value: string) {
  Object.defineProperty(document, "visibilityState", { configurable: true, value })
}

const flush = () => act(async () => { await Promise.resolve() })

describe("useWakeLock", () => {
  beforeEach(() => {
    sentinels = []
    request.mockClear()
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } })
    setVisibility("visible")
  })
  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).wakeLock
    delete (document as unknown as Record<string, unknown>).visibilityState
  })

  it("holds the lock only while active", async () => {
    const { rerender } = renderHook(({ active }) => useWakeLock(active), { initialProps: { active: false } })
    expect(request).not.toHaveBeenCalled()
    rerender({ active: true })
    await flush()
    expect(request).toHaveBeenCalledWith("screen")
    rerender({ active: false })
    expect(sentinels[0].release).toHaveBeenCalled()
  })

  it("re-acquires after the browser drops it on a tab switch", async () => {
    renderHook(() => useWakeLock(true))
    await flush()
    // Hidden: the browser releases the lock on its own
    setVisibility("hidden")
    await act(async () => { await sentinels[0].release() })
    document.dispatchEvent(new Event("visibilitychange"))
    expect(request).toHaveBeenCalledTimes(1)
    setVisibility("visible")
    document.dispatchEvent(new Event("visibilitychange"))
    await flush()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it("does nothing where the API is missing", () => {
    delete (navigator as unknown as Record<string, unknown>).wakeLock
    expect(() => renderHook(() => useWakeLock(true))).not.toThrow()
  })
})
