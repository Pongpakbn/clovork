import { describe, it, expect, vi, beforeEach } from "vitest"
import { initTRPC } from "@trpc/server"
import { resetRateLimiterForTesting } from "@/server/lib/rate-limit"

const { mockDb } = vi.hoisted(() => {
  const chain = {
    where: vi.fn().mockResolvedValue([]),
    innerJoin: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue([]),
    }),
  }
  return {
    mockDb: {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue(chain),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockResolvedValue(undefined),
      }),
      transaction: vi.fn().mockImplementation(async (cb: (tx: {
        insert: ReturnType<typeof vi.fn>
      }) => Promise<unknown>) => {
        const tx = {
          insert: vi.fn().mockReturnValue({
            values: vi.fn().mockResolvedValue(undefined),
            onConflictDoUpdate: vi.fn().mockReturnValue({
              values: vi.fn().mockResolvedValue(undefined),
            }),
          }),
        }
        return cb(tx)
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

import { dataRouter } from "@/server/trpc/routers/data"

const t = initTRPC.context<{ db: typeof mockDb; user: { id: string }; ip: string }>().create()

const createCaller = (userId = "user_test") => {
  const testRouter = t.router({ data: dataRouter })
  return t.createCallerFactory(testRouter)({
    db: mockDb,
    user: { id: userId },
    ip: "127.0.0.1",
  })
}

describe("dataRouter.exportAll", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.__chain.where.mockResolvedValue([])
    mockDb.__chain.innerJoin.mockReturnValue({
      where: vi.fn().mockResolvedValue([]),
    })
  })

  it("exports data with version 1", async () => {
    const caller = createCaller()
    const result = await caller.data.exportAll()
    expect(result.version).toBe(1)
  })

  it("includes exportedAt timestamp", async () => {
    const caller = createCaller()
    const result = await caller.data.exportAll()
    expect(result.exportedAt).toBeDefined()
    expect(new Date(result.exportedAt).getTime()).not.toBeNaN()
  })

  it("returns tasks, sessions, columns, tags arrays", async () => {
    const caller = createCaller()
    const result = await caller.data.exportAll()
    expect(result).toHaveProperty("tasks")
    expect(result).toHaveProperty("sessions")
    expect(result).toHaveProperty("columns")
    expect(result).toHaveProperty("tags")
  })
})

describe("dataRouter.importAll", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetRateLimiterForTesting()
    mockDb.__chain.where.mockResolvedValue([])
  })

  it("rejects invalid JSON", async () => {
    const caller = createCaller()
    await expect(caller.data.importAll({ data: "not-json{{{" })).rejects.toThrow("Invalid JSON data")
  })

  it("rejects invalid backup format", async () => {
    const caller = createCaller()
    await expect(
      caller.data.importAll({ data: JSON.stringify({ invalid: true }) })
    ).rejects.toThrow("Missing version field")
  })

  it("accepts valid minimal backup", async () => {
    const caller = createCaller()
    const backup = { version: 1, tasks: [] }
    const result = await caller.data.importAll({ data: JSON.stringify(backup) })
    expect(result.success).toBe(true)
    expect(result.imported.tasks).toBe(0)
  })

  it("imports tasks from backup", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [{
        id: "task_1",
        title: "Test Task",
        columnId: "col_1",
        position: 1,
        createdAt: new Date().toISOString(),
      }],
      columns: [{ id: "col_1", title: "To Do", position: 0 }],
    }
    const result = await caller.data.importAll({ data: JSON.stringify(backup) })
    expect(result.imported.tasks).toBe(1)
    expect(mockDb.transaction).toHaveBeenCalled()
  })

  it("imports sessions from backup", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [],
      sessions: [{
        type: "work",
        durationMinutes: 25,
        startedAt: new Date().toISOString(),
      }],
    }
    const result = await caller.data.importAll({ data: JSON.stringify(backup) })
    expect(result.imported.sessions).toBe(1)
  })

  it("rejects tasks with invalid recurrence", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [{
        id: "t1",
        title: "Task",
        columnId: "c1",
        position: 0,
        createdAt: new Date().toISOString(),
        recurrence: "monthly",
      }],
    }
    await expect(
      caller.data.importAll({ data: JSON.stringify(backup) })
    ).rejects.toThrow()
  })

  it("rejects sessions with invalid type", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [],
      sessions: [{
        type: "nap",
        durationMinutes: 30,
        startedAt: new Date().toISOString(),
      }],
    }
    await expect(
      caller.data.importAll({ data: JSON.stringify(backup) })
    ).rejects.toThrow()
  })

  it("rejects tags with invalid hex color", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [],
      tags: [{ id: "t1", name: "Work", color: "red" }],
    }
    await expect(
      caller.data.importAll({ data: JSON.stringify(backup) })
    ).rejects.toThrow()
  })

  it("rejects tag name over 20 chars", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [],
      tags: [{ id: "t1", name: "x".repeat(21), color: "#ff0000" }],
    }
    await expect(
      caller.data.importAll({ data: JSON.stringify(backup) })
    ).rejects.toThrow()
  })

  it("rejects tasks array exceeding max length", async () => {
    const caller = createCaller()
    const tasks = Array.from({ length: 501 }, (_, i) => ({
      id: `t${i}`,
      title: `Task ${i}`,
      columnId: "c1",
      position: i,
      createdAt: new Date().toISOString(),
    }))
    const backup = { version: 1, tasks }
    await expect(
      caller.data.importAll({ data: JSON.stringify(backup) })
    ).rejects.toThrow()
  })

  it("rejects invalid date format in dailyStats", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [],
      dailyStats: [{ date: "not-a-date", totalPomodoros: 5, totalWorkMinutes: 125 }],
    }
    await expect(
      caller.data.importAll({ data: JSON.stringify(backup) })
    ).rejects.toThrow()
  })

  it("rejects negative pomodoros in dailyStats", async () => {
    const caller = createCaller()
    const backup = {
      version: 1,
      tasks: [],
      dailyStats: [{ date: "2024-01-01", totalPomodoros: -1, totalWorkMinutes: 25 }],
    }
    await expect(
      caller.data.importAll({ data: JSON.stringify(backup) })
    ).rejects.toThrow()
  })
})
