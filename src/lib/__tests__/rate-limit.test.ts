import { describe, it, expect, beforeEach, vi } from "vitest"
import { rateLimit, resetRateLimiterForTesting } from "@/server/lib/rate-limit"

describe("rateLimit", () => {
  beforeEach(() => {
    resetRateLimiterForTesting()
  })

  it("allows first request", () => {
    const result = rateLimit("test:1", 5, 60_000)
    expect(result.allowed).toBe(true)
    expect(result.remaining).toBe(4)
  })

  it("blocks when limit is exceeded", () => {
    const key = "test:limit"
    rateLimit(key, 3, 60_000)
    rateLimit(key, 3, 60_000)
    rateLimit(key, 3, 60_000)
    const result = rateLimit(key, 3, 60_000)
    expect(result.allowed).toBe(false)
    expect(result.remaining).toBe(0)
    expect(result.retryAfterMs).toBeGreaterThan(0)
  })

  it("tracks different keys independently", () => {
    const limit = 1
    rateLimit("key:a", limit, 60_000)
    expect(rateLimit("key:a", limit, 60_000).allowed).toBe(false)
    expect(rateLimit("key:b", limit, 60_000).allowed).toBe(true)
  })

  it("resets after window expires", () => {
    vi.useFakeTimers()
    const key = "test:window"
    const windowMs = 60_000

    rateLimit(key, 2, windowMs)
    rateLimit(key, 2, windowMs)
    expect(rateLimit(key, 2, windowMs).allowed).toBe(false)

    vi.advanceTimersByTime(windowMs + 1)
    expect(rateLimit(key, 2, windowMs).allowed).toBe(true)

    vi.useRealTimers()
  })
})
