import { describe, it, expect, beforeEach, vi } from "vitest"
import { rateLimit } from "@/lib/rate-limit"

// We need to re-import for each test to reset the module-level store
describe("rateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2025-01-15T12:00:00Z"))
  })

  it("returns false (not rate-limited) on first request", () => {
    expect(rateLimit("1.2.3.4")).toBe(false)
  })

  it("returns true when limit is exceeded", () => {
    const ip = "1.2.3.4"
    const limit = 3
    rateLimit(ip, limit)
    rateLimit(ip, limit)
    rateLimit(ip, limit)
    expect(rateLimit(ip, limit)).toBe(true)
  })

  it("resets after the window expires", () => {
    const ip = "5.6.7.8"
    const limit = 2
    const windowMs = 60_000

    rateLimit(ip, limit, windowMs)
    rateLimit(ip, limit, windowMs)
    expect(rateLimit(ip, limit, windowMs)).toBe(true)

    // Advance past the window
    vi.advanceTimersByTime(windowMs + 1)
    expect(rateLimit(ip, limit, windowMs)).toBe(false)
  })

  it("tracks different IPs independently", () => {
    const limit = 1
    rateLimit("a", limit)
    expect(rateLimit("a", limit)).toBe(true)
    expect(rateLimit("b", limit)).toBe(false)
  })

  it("uses default limit of 5 and window of 60s", () => {
    const ip = "10.0.0.1"
    for (let i = 0; i < 5; i++) rateLimit(ip)
    expect(rateLimit(ip)).toBe(true)
  })
})
