import { describe, it, expect, vi, beforeEach } from "vitest"
import { initTRPC } from "@trpc/server"

const { mockDb } = vi.hoisted(() => {
  // Build a thenable chain so `where` supports both await and .limit(1)
  function createThenableChain() {
    const chain: { limit: ReturnType<typeof vi.fn>; where: ReturnType<typeof vi.fn> } = {
      limit: vi.fn().mockResolvedValue([]),
      where: vi.fn(),
    }
    chain.where = vi.fn().mockImplementation(() => {
      // Make the returned value both thenable and chainable
      const result: Record<string, unknown> = {
        limit: chain.limit,
        then: (resolve?: ((value: unknown) => unknown) | null, reject?: (reason?: unknown) => unknown) => Promise.resolve([]).then(resolve ?? (() => {}), reject),
      }
      return result
    })
    return chain
  }
  const chain = createThenableChain()
  return {
    mockDb: {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue(chain),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          onConflictDoNothing: vi.fn().mockResolvedValue(undefined),
        }),
      }),
      __chain: chain,
    },
  }
})

vi.mock("@/server/db", () => ({
  db: mockDb,
}))

import { mockAuth } from "./helpers/mock-auth"
mockAuth()

vi.mock("@/server/lib/streak", () => ({
  computeStreak: vi.fn().mockReturnValue({ streak: 0, hasSessionsToday: false }),
}))

import { BADGES, achievementsRouter } from "@/server/trpc/routers/achievements"

const t = initTRPC.context<{ db: typeof mockDb; user: { id: string }; ip: string }>().create()

const createCaller = (userId = "user_test") => {
  const testRouter = t.router({ achievements: achievementsRouter })
  return t.createCallerFactory(testRouter)({
    db: mockDb,
    user: { id: userId },
    ip: "127.0.0.1",
  })
}

describe("BADGES constant", () => {
  it("has expected badge IDs", () => {
    const ids = BADGES.map(b => b.id)
    expect(ids).toContain("first_pomodoro")
    expect(ids).toContain("streak_3")
    expect(ids).toContain("streak_7")
    expect(ids).toContain("streak_30")
    expect(ids).toContain("hundred_pomodoros")
    expect(ids).toContain("early_bird")
    expect(ids).toContain("night_owl")
  })

  it("each badge has id, name, description, icon", () => {
    BADGES.forEach(badge => {
      expect(badge.id).toBeTruthy()
      expect(badge.name).toBeTruthy()
      expect(badge.description).toBeTruthy()
      expect(badge.icon).toBeTruthy()
    })
  })
})

describe("achievementsRouter.list", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Restore the chainable where implementation
    mockDb.__chain.where.mockImplementation(() => ({
      limit: mockDb.__chain.limit,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve([]).then(resolve),
    }))
  })

  it("returns all badges with unlocked status", async () => {
    const caller = createCaller()
    const result = await caller.achievements.list()
    expect(result).toHaveLength(BADGES.length)
    result.forEach(badge => {
      expect(badge).toHaveProperty("unlocked")
      expect(badge).toHaveProperty("unlockedAt")
    })
  })

  it("marks unlocked badges correctly", async () => {
    mockDb.__chain.where.mockImplementation(() => ({
      limit: mockDb.__chain.limit,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve([
        { badgeId: "first_pomodoro", unlockedAt: new Date() },
      ]).then(resolve),
    }))
    const caller = createCaller()
    const result = await caller.achievements.list()
    const firstPomodoro = result.find(b => b.id === "first_pomodoro")
    expect(firstPomodoro?.unlocked).toBe(true)
    const otherBadge = result.find(b => b.id === "streak_3")
    expect(otherBadge?.unlocked).toBe(false)
  })
})

describe("achievementsRouter.check", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.__chain.where.mockImplementation(() => ({
      limit: mockDb.__chain.limit,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve([]).then(resolve),
    }))
    mockDb.__chain.limit.mockResolvedValue([])
  })

  it("unlocks first_pomodoro when user has 1+ completed work sessions", async () => {
    // .limit(1) is called 3 times: totalWorkRows, earlyBirdRows, nightOwlRows
    mockDb.__chain.limit
      .mockResolvedValueOnce([{ count: 1 }])   // totalWorkRows
      .mockResolvedValueOnce([])                 // earlyBirdRows
      .mockResolvedValueOnce([])                 // nightOwlRows

    const caller = createCaller()
    const result = await caller.achievements.check()
    const ids = result.map(b => b.id)
    expect(ids).toContain("first_pomodoro")
  })

  it("returns empty array when no new achievements", async () => {
    mockDb.__chain.limit
      .mockResolvedValueOnce([{ count: 0 }])   // totalWorkRows
      .mockResolvedValueOnce([])                 // earlyBirdRows
      .mockResolvedValueOnce([])                 // nightOwlRows

    const caller = createCaller()
    const result = await caller.achievements.check()
    expect(result).toHaveLength(0)
  })

  it("does not re-unlock already unlocked badges", async () => {
    let callCount = 0
    mockDb.__chain.where.mockImplementation(() => ({
      limit: mockDb.__chain.limit,
      then: (resolve: (value: unknown) => unknown) => {
        callCount++
        if (callCount === 1) return Promise.resolve([{ badgeId: "first_pomodoro" }]).then(resolve)
        return Promise.resolve([]).then(resolve)
      },
    }))
    mockDb.__chain.limit
      .mockResolvedValueOnce([{ count: 5 }])   // totalWorkRows
      .mockResolvedValueOnce([])                 // earlyBirdRows
      .mockResolvedValueOnce([])                 // nightOwlRows

    const caller = createCaller()
    const result = await caller.achievements.check()
    const ids = result.map(b => b.id)
    expect(ids).not.toContain("first_pomodoro")
  })
})
