import { describe, it, expect, vi, beforeEach } from "vitest"
import { initTRPC } from "@trpc/server"
import { resetRateLimiterForTesting } from "@/server/lib/rate-limit"
import { mockAuth } from "./helpers/mock-auth"

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    select: vi.fn(),
    insert: vi.fn(),
    delete: vi.fn(),
    update: vi.fn(),
    transaction: vi.fn(),
  },
}))

vi.mock("@/server/db", () => ({
  db: mockDb,
}))

mockAuth()

import { tagsRouter } from "@/server/trpc/routers/tags"

const t = initTRPC.context<{ db: typeof mockDb; user: { id: string }; ip: string }>().create()

const createCaller = (userId = "user_test") => {
  const testRouter = t.router({ tags: tagsRouter })
  return t.createCallerFactory(testRouter)({
    db: mockDb,
    user: { id: userId },
    ip: "127.0.0.1",
  })
}

// Helper: build a tx mock with configurable select results
// Each select call returns a chain: select → from → where → { limit | thenable }
interface TxMock {
  select: ReturnType<typeof vi.fn>
  delete: ReturnType<typeof vi.fn>
  insert: ReturnType<typeof vi.fn>
}

function buildTx(overrides: { selects?: Record<string, unknown>[][]; deleteResult?: ReturnType<typeof vi.fn>; insertResult?: ReturnType<typeof vi.fn> } = {}): TxMock {
  const selects = overrides.selects ?? [[]]
  let selectIndex = 0
  return {
    select: vi.fn().mockImplementation(() => {
      const result = selects[selectIndex++] ?? []
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockImplementation(() => ({
            limit: vi.fn().mockResolvedValue(result),
            // Also thenable for queries that await .where() directly (no .limit())
            then: (resolve: (value: unknown) => unknown, reject?: (reason?: unknown) => unknown) => Promise.resolve(result).then(resolve, reject),
          })),
        }),
      }
    }),
    delete: overrides.deleteResult ?? vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
    insert: overrides.insertResult ?? vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) }),
  }
}

describe("tagsRouter.delete", () => {
  beforeEach(() => { vi.clearAllMocks(); resetRateLimiterForTesting() })

  it("throws NOT_FOUND when tag does not belong to user", async () => {
    const tx = buildTx({ selects: [[]] })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller("user_A")
    await expect(caller.tags.delete({ id: "tag_other" })).rejects.toThrow("Tag not found")
  })

  it("deletes tag (cascade handles task_tags automatically)", async () => {
    const txDelete = vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) })
    const tx = buildTx({ selects: [[{ id: "tag_1" }]], deleteResult: txDelete })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller()
    const result = await caller.tags.delete({ id: "tag_1" })

    expect(result).toEqual({ deleted: true, id: "tag_1" })
    // Only 1 delete call: the tag itself (task_tags handled by ON DELETE CASCADE)
    expect(txDelete).toHaveBeenCalledTimes(1)
  })

  it("rolls back on delete failure", async () => {
    const txDelete = vi.fn().mockReturnValue({
      where: vi.fn().mockRejectedValue(new Error("DB error")),
    })
    const tx = buildTx({ selects: [[{ id: "tag_1" }]], deleteResult: txDelete })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller()
    await expect(caller.tags.delete({ id: "tag_1" })).rejects.toThrow("DB error")
  })
})

describe("tagsRouter.update", () => {
  beforeEach(() => { vi.clearAllMocks(); resetRateLimiterForTesting() })

  it("throws NOT_FOUND when updating non-existent or unauthorized tag", async () => {
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([]),
        }),
      }),
    })

    const caller = createCaller("user_A")
    await expect(caller.tags.update({ id: "tag_other", name: "new" })).rejects.toThrow("Tag not found")
  })

  it("returns updated tag on success", async () => {
    const updatedTag = { id: "tag_1", name: "updated", color: "#fff", userId: "user_test" }
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([updatedTag]),
        }),
      }),
    })

    const caller = createCaller()
    const result = await caller.tags.update({ id: "tag_1", name: "updated" })
    expect(result).toEqual(updatedTag)
  })
})

describe("tagsRouter.getForTask", () => {
  beforeEach(() => { vi.clearAllMocks(); resetRateLimiterForTesting() })

  it("returns empty array when task does not belong to user", async () => {
    mockDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([]),
        }),
      }),
    })

    const caller = createCaller("user_A")
    const result = await caller.tags.getForTask({ taskId: "task_other" })
    expect(result).toEqual([])
  })

  it("returns tags when task belongs to user", async () => {
    const fakeTags = [
      { id: "tag_1", name: "Work", color: "#ff0000" },
      { id: "tag_2", name: "Personal", color: "#00ff00" },
    ]

    // 1st select: task ownership
    mockDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([{ id: "task_1" }]),
        }),
      }),
    })
    // 2nd select: tags query with innerJoin
    mockDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        innerJoin: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(fakeTags),
        }),
      }),
    })

    const caller = createCaller()
    const result = await caller.tags.getForTask({ taskId: "task_1" })
    expect(result).toEqual(fakeTags)
  })
})

describe("tagsRouter.setForTask", () => {
  beforeEach(() => { vi.clearAllMocks(); resetRateLimiterForTesting() })

  it("throws NOT_FOUND when task does not belong to user", async () => {
    // All inside transaction now — tx.select returns empty for task
    const tx = buildTx({ selects: [[]] })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller("user_A")
    await expect(caller.tags.setForTask({ taskId: "task_other", tagIds: ["tag_1"] }))
      .rejects.toThrow("Task not found")
  })

  it("throws FORBIDDEN when some tags do not belong to user", async () => {
    // 1st select (task): found, 2nd select (tags): only 1 of 2
    const tx = buildTx({
      selects: [[{ id: "task_1" }], [{ id: "tag_1" }]],
    })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller()
    await expect(caller.tags.setForTask({ taskId: "task_1", tagIds: ["tag_1", "tag_other"] }))
      .rejects.toThrow("One or more tags do not belong to you")
  })

  it("wraps delete + bulk insert in transaction", async () => {
    const txValues = vi.fn().mockResolvedValue(undefined)
    const txDelete = vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) })
    const txInsert = vi.fn().mockReturnValue({ values: txValues })
    const tx = buildTx({
      selects: [[{ id: "task_1" }], [{ id: "tag_1" }, { id: "tag_2" }]],
      deleteResult: txDelete,
      insertResult: txInsert,
    })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller()
    const result = await caller.tags.setForTask({ taskId: "task_1", tagIds: ["tag_1", "tag_2"] })

    expect(result).toEqual({ ok: true })
    expect(txDelete).toHaveBeenCalledTimes(1)
    expect(txInsert).toHaveBeenCalledTimes(1)
    expect(txValues).toHaveBeenCalledWith(
      expect.arrayContaining([
        { taskId: "task_1", tagId: "tag_1" },
        { taskId: "task_1", tagId: "tag_2" },
      ])
    )
  })

  it("rolls back on insert failure — no partial write", async () => {
    const tx = buildTx({
      selects: [[{ id: "task_1" }], [{ id: "tag_1" }]],
      deleteResult: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
      insertResult: vi.fn().mockReturnValue({
        values: vi.fn().mockRejectedValue(new Error("Unique constraint violation")),
      }),
    })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller()
    await expect(caller.tags.setForTask({ taskId: "task_1", tagIds: ["tag_1"] }))
      .rejects.toThrow("Unique constraint violation")
  })

  it("handles empty tagIds — only deletes, no insert", async () => {
    const txDelete = vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) })
    const txInsert = vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) })
    // Only 1 select needed (task ownership), no tag check when tagIds empty
    const tx = buildTx({
      selects: [[{ id: "task_1" }]],
      deleteResult: txDelete,
      insertResult: txInsert,
    })
    mockDb.transaction.mockImplementation(async (cb: (tx: TxMock) => Promise<unknown>) => await cb(tx))

    const caller = createCaller()
    const result = await caller.tags.setForTask({ taskId: "task_1", tagIds: [] })

    expect(result).toEqual({ ok: true })
    expect(txDelete).toHaveBeenCalledTimes(1)
    expect(txInsert).not.toHaveBeenCalled()
  })
})

describe("tagsRouter rate limiting", () => {
  beforeEach(() => { vi.clearAllMocks(); resetRateLimiterForTesting() })

  it("rate-limit function blocks after limit exceeded", async () => {
    // Test the rate-limit function directly — isolated from router
    const { rateLimit } = await import("@/server/lib/rate-limit")
    const key = `test:rl:${Date.now()}`

    const r1 = rateLimit(key, 2, 10_000)
    expect(r1.allowed).toBe(true)
    expect(r1.remaining).toBe(1)

    const r2 = rateLimit(key, 2, 10_000)
    expect(r2.allowed).toBe(true)
    expect(r2.remaining).toBe(0)

    const r3 = rateLimit(key, 2, 10_000)
    expect(r3.allowed).toBe(false)
    expect(r3.remaining).toBe(0)
  })

  it("rate-limit resets after window expires", async () => {
    const { rateLimit } = await import("@/server/lib/rate-limit")
    const key = `test:rl:reset:${Date.now()}`

    rateLimit(key, 1, 0) // 0ms window = already expired
    const result = rateLimit(key, 1, 0)
    expect(result.allowed).toBe(true)
  })
})
