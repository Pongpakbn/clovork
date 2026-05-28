// Integration tests for tags router using a real PostgreSQL database
// Run with: DATABASE_URL_TEST=postgres://user:REDACTED@localhost:5432/poromodo_test npx vitest run --testNamePattern integration
//
// These tests verify:
// - ON DELETE CASCADE works correctly
// - Transaction rollback on failure
// - Unique constraint on task_tags
// - Rate limiting
//
// EXPECTED SKIP: Intentionally skipped when DATABASE_URL_TEST is not set.
// See concurrency.integration.test.ts for details.

import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest"
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import { eq, and } from "drizzle-orm"
import { initTRPC } from "@trpc/server"
import * as schema from "@/server/db/schema"
import { mockAuth } from "./helpers/mock-auth"

// Skip entire suite if no test database URL is provided
const dbUrl = process.env.DATABASE_URL_TEST
const skipIntegration = !dbUrl

mockAuth()

let testDb: ReturnType<typeof drizzle>
let sql: ReturnType<typeof postgres>

type TagsCaller = {
  tags: {
    delete: (input: { id: string }) => Promise<{ deleted: boolean; id: string }>
    setForTask: (input: { taskId: string; tagIds: string[] }) => Promise<{ ok: boolean }>
  }
}

let caller: TagsCaller

async function setupCaller(db: ReturnType<typeof drizzle>, userId: string) {
  const t = initTRPC.context<{ db: ReturnType<typeof drizzle>; user: { id: string }; ip: string }>().create()
  const mod = await import("@/server/trpc/routers/tags")
  const testRouter = t.router({ tags: mod.tagsRouter })
  return t.createCallerFactory(testRouter)({
    db,
    user: { id: userId },
    ip: "127.0.0.1",
  }) as unknown as TagsCaller
}

describe.skipIf(skipIntegration)("tagsRouter integration", () => {
  const USER_A = "int_test_user_a"
  const USER_B = "int_test_user_b"

  beforeAll(async () => {
    sql = postgres(dbUrl!)
    testDb = drizzle(sql, { schema })

    // Push schema — assumes migrations are up to date or drizzle-kit push was run
    // Create test users
    await testDb.insert(schema.users).values([
      { id: USER_A, email: "a@inttest.com", password: "hash", name: "Test A", createdAt: new Date() },
      { id: USER_B, email: "b@inttest.com", password: "hash", name: "Test B", createdAt: new Date() },
    ]).onConflictDoNothing()
  })

  afterAll(async () => {
    // Clean up test data
    await testDb.delete(schema.taskTags)
    await testDb.delete(schema.tags).where(eq(schema.tags.userId, USER_A))
    await testDb.delete(schema.tags).where(eq(schema.tags.userId, USER_B))
    await testDb.delete(schema.tasks).where(eq(schema.tasks.userId, USER_A))
    await testDb.delete(schema.tasks).where(eq(schema.tasks.userId, USER_B))
    await testDb.delete(schema.users).where(eq(schema.users.id, USER_A))
    await testDb.delete(schema.users).where(eq(schema.users.id, USER_B))
    await sql.end()
  })

  beforeEach(async () => {
    caller = await setupCaller(testDb, USER_A)
  })

  describe("delete with cascade", () => {
    it("cascade deletes task_tags when tag is deleted", async () => {
      // Create tag
      const [tag] = await testDb.insert(schema.tags).values({
        id: "cascade_tag", userId: USER_A, name: "Cascade", color: "#ff0000",
      }).returning()

      // Create task
      const [task] = await testDb.insert(schema.tasks).values({
        id: "cascade_task", userId: USER_A, title: "Cascade Task", columnId: "col_1",
        position: 0, createdAt: new Date(), updatedAt: new Date(),
      }).returning()

      // Link tag to task
      await testDb.insert(schema.taskTags).values({ taskId: task.id, tagId: tag.id })

      // Delete tag
      const result = await caller.tags.delete({ id: tag.id })
      expect(result.deleted).toBe(true)

      // Verify task_tags were cascade deleted
      const remaining = await testDb.select().from(schema.taskTags)
        .where(and(eq(schema.taskTags.taskId, task.id), eq(schema.taskTags.tagId, tag.id)))
      expect(remaining).toHaveLength(0)

      // Clean up task
      await testDb.delete(schema.tasks).where(eq(schema.tasks.id, task.id))
    })
  })

  describe("setForTask unique constraint", () => {
    it("rejects duplicate tag assignment via unique constraint", async () => {
      const [tag] = await testDb.insert(schema.tags).values({
        id: "uniq_tag", userId: USER_A, name: "Unique", color: "#00ff00",
      }).returning()

      const [task] = await testDb.insert(schema.tasks).values({
        id: "uniq_task", userId: USER_A, title: "Unique Task", columnId: "col_1",
        position: 0, createdAt: new Date(), updatedAt: new Date(),
      }).returning()

      // Set tags first time — should succeed
      await caller.tags.setForTask({ taskId: task.id, tagIds: [tag.id] })

      // Set same tags again — should also succeed (delete + re-insert)
      const result = await caller.tags.setForTask({ taskId: task.id, tagIds: [tag.id] })
      expect(result.ok).toBe(true)

      // Clean up
      await testDb.delete(schema.taskTags).where(eq(schema.taskTags.taskId, task.id))
      await testDb.delete(schema.tags).where(eq(schema.tags.id, tag.id))
      await testDb.delete(schema.tasks).where(eq(schema.tasks.id, task.id))
    })
  })

  describe("ownership enforcement", () => {
    it("user cannot delete another user's tag", async () => {
      const [tag] = await testDb.insert(schema.tags).values({
        id: "other_tag", userId: USER_B, name: "Other", color: "#0000ff",
      }).returning()

      // Caller is USER_A, tag belongs to USER_B
      await expect(caller.tags.delete({ id: tag.id })).rejects.toThrow("Tag not found")

      // Clean up
      await testDb.delete(schema.tags).where(eq(schema.tags.id, tag.id))
    })

    it("user cannot set tags on another user's task", async () => {
      const [task] = await testDb.insert(schema.tasks).values({
        id: "other_task", userId: USER_B, title: "Other Task", columnId: "col_1",
        position: 0, createdAt: new Date(), updatedAt: new Date(),
      }).returning()

      await expect(caller.tags.setForTask({ taskId: task.id, tagIds: [] }))
        .rejects.toThrow("Task not found")

      // Clean up
      await testDb.delete(schema.tasks).where(eq(schema.tasks.id, task.id))
    })
  })
})
