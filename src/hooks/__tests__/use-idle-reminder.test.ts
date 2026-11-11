import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { renderHook } from "@testing-library/react"
import { useIdleReminder } from "@/hooks/use-idle-reminder"

const sendNotification = vi.fn()
vi.mock("@/lib/timer-notifications", () => ({
  sendNotification: (...args: unknown[]) => sendNotification(...args),
}))

const FIVE_MIN = 5 * 60 * 1000
const TEN_MIN = 10 * 60 * 1000

describe("useIdleReminder", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sendNotification.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("nudges after 5 idle minutes, then every 10", () => {
    const { unmount } = renderHook(() => useIdleReminder(false, true))
    vi.advanceTimersByTime(FIVE_MIN - 1)
    expect(sendNotification).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(sendNotification).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(TEN_MIN)
    expect(sendNotification).toHaveBeenCalledTimes(2)
    unmount()
  })

  it("stops after 3 reminders until activity re-arms it", () => {
    const { unmount } = renderHook(() => useIdleReminder(false, true))
    vi.advanceTimersByTime(FIVE_MIN + TEN_MIN * 10)
    expect(sendNotification).toHaveBeenCalledTimes(3)
    window.dispatchEvent(new Event("mousemove"))
    vi.advanceTimersByTime(FIVE_MIN)
    expect(sendNotification).toHaveBeenCalledTimes(4)
    unmount()
  })

  it.each([false, undefined])("stays silent unless explicitly enabled (enabled=%s)", enabled => {
    const { unmount } = renderHook(() => useIdleReminder(false, enabled))
    vi.advanceTimersByTime(FIVE_MIN * 3)
    expect(sendNotification).not.toHaveBeenCalled()
    unmount()
  })

  it("stays silent while the timer is running", () => {
    const { unmount } = renderHook(() => useIdleReminder(true, true))
    vi.advanceTimersByTime(FIVE_MIN * 3)
    expect(sendNotification).not.toHaveBeenCalled()
    unmount()
  })

  it("activity re-arms the idle clock", () => {
    const { unmount } = renderHook(() => useIdleReminder(false, true))
    vi.advanceTimersByTime(FIVE_MIN - 1000)
    window.dispatchEvent(new Event("mousemove"))
    vi.advanceTimersByTime(FIVE_MIN - 1000)
    expect(sendNotification).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(sendNotification).toHaveBeenCalledTimes(1)
    unmount()
  })
})
