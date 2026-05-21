import { describe, it, expect } from "vitest"
import { computeStreak } from "@/server/lib/streak"

function makeDate(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().split("T")[0]
}

describe("computeStreak", () => {
  it("returns streak 0 when no sessions", () => {
    const result = computeStreak(new Set())
    expect(result.streak).toBe(0)
    expect(result.hasSessionsToday).toBe(false)
  })

  it("returns streak 1 when only today has a session", () => {
    const dates = new Set([makeDate(0)])
    const result = computeStreak(dates)
    expect(result.streak).toBe(1)
    expect(result.hasSessionsToday).toBe(true)
  })

  it("computes consecutive day streak", () => {
    const dates = new Set([makeDate(0), makeDate(1), makeDate(2), makeDate(3)])
    const result = computeStreak(dates)
    expect(result.streak).toBe(4)
    expect(result.hasSessionsToday).toBe(true)
  })

  it("counts yesterday as valid start if no session today", () => {
    const dates = new Set([makeDate(1), makeDate(2)])
    const result = computeStreak(dates)
    expect(result.streak).toBe(2)
    expect(result.hasSessionsToday).toBe(false)
  })

  it("stops at a gap in the streak", () => {
    const dates = new Set([makeDate(0), makeDate(1), makeDate(3), makeDate(4)])
    const result = computeStreak(dates)
    expect(result.streak).toBe(2)
  })

  it("ignores future dates", () => {
    const futureDate = new Date()
    futureDate.setDate(futureDate.getDate() + 5)
    const dates = new Set([futureDate.toISOString().split("T")[0]])
    const result = computeStreak(dates)
    expect(result.streak).toBe(0)
  })

  it("handles long streaks up to 60 days", () => {
    const dates = new Set<string>()
    for (let i = 0; i < 30; i++) dates.add(makeDate(i))
    const result = computeStreak(dates)
    expect(result.streak).toBe(30)
  })
})
