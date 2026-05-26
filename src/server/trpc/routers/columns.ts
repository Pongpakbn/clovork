import { z } from "zod"
import { eq, and, asc } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { columns, tasks } from "@/server/db/schema"
import { createColumnSchema, updateColumnSchema } from "@/lib/validators/column"
import { POLICIES, checkRateLimit } from "@/server/lib/rate-limit-policy"
import { auditLog } from "@/server/lib/audit-log"
import { assertFound } from "@/server/lib/ownership"

export const columnsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(columns)
      .where(eq(columns.userId, ctx.user.id))
      .orderBy(columns.position)
  }),

  upsertDefault: protectedProcedure.mutation(async ({ ctx }) => {
    const existing = await ctx.db.select().from(columns)
      .where(eq(columns.userId, ctx.user.id))

    if (existing.length > 0) return existing

    const defaults = [
      { id: `backlog_${ctx.user.id}`, userId: ctx.user.id, title: "Backlog", position: 0, color: "#6b7280" },
      { id: `todo_${ctx.user.id}`, userId: ctx.user.id, title: "To Do", position: 1, color: "#3b82f6" },
      { id: `doing_${ctx.user.id}`, userId: ctx.user.id, title: "In Progress", position: 2, color: "#f59e0b" },
      { id: `done_${ctx.user.id}`, userId: ctx.user.id, title: "Done", position: 3, color: "#22c55e" },
    ]

    for (const col of defaults) {
      await ctx.db.insert(columns).values(col)
    }
    return ctx.db.select().from(columns)
      .where(eq(columns.userId, ctx.user.id))
      .orderBy(columns.position)
  }),

  create: protectedProcedure
    .input(createColumnSchema)
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.COLUMN_WRITE, `column:create:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "column_create", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      return ctx.db.insert(columns).values({
        ...input,
        userId: ctx.user.id,
      }).returning()
    }),

  update: protectedProcedure
    .input(updateColumnSchema)
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.COLUMN_WRITE, `column:update:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "column_update", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      const { id, ...rest } = input
      const result = await ctx.db.update(columns)
        .set(rest)
        .where(and(eq(columns.id, id), eq(columns.userId, ctx.user.id)))
        .returning()
      return assertFound(result, "Column")
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.COLUMN_WRITE, `column:delete:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "column_delete", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      const result = await ctx.db.delete(columns)
        .where(and(eq(columns.id, input.id), eq(columns.userId, ctx.user.id)))
        .returning()
      const deleted = assertFound(result, "Column")

      // Move orphaned tasks to the first available column
      const [firstCol] = await ctx.db.select({ id: columns.id }).from(columns)
        .where(eq(columns.userId, ctx.user.id))
        .orderBy(asc(columns.position))
        .limit(1)
      if (firstCol) {
        await ctx.db.update(tasks)
          .set({ columnId: firstCol.id, updatedAt: new Date() })
          .where(and(eq(tasks.columnId, input.id), eq(tasks.userId, ctx.user.id)))
      }

      return deleted
    }),
})
