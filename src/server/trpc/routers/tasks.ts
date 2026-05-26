import { z } from "zod"
import { eq, and, asc, gt, ne, gte, lte, sql, inArray } from "drizzle-orm"
import { nanoid } from "nanoid"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { tasks, columns } from "@/server/db/schema"
import { createTaskSchema, updateTaskSchema, moveTaskSchema } from "@/lib/validators/task"
import { POLICIES, checkRateLimit } from "@/server/lib/rate-limit-policy"
import { auditLog } from "@/server/lib/audit-log"
import { assertFound } from "@/server/lib/ownership"

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 200

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function isSameWeek(a: Date, b: Date) {
  const startOfWeek = (d: Date) => {
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1)
    const s = new Date(d)
    s.setDate(diff)
    s.setHours(0, 0, 0, 0)
    return s
  }
  return startOfWeek(a).getTime() === startOfWeek(b).getTime()
}

export const tasksRouter = router({
  list: protectedProcedure
    .input(z.object({
      cursor: z.string().optional(),
      limit: z.number().min(1).max(MAX_LIMIT).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const limit = input?.limit ?? DEFAULT_LIMIT
      const cursor = input?.cursor

      const rows = await ctx.db.select().from(tasks)
        .where(
          cursor
            ? and(eq(tasks.userId, ctx.user.id), gt(tasks.position, parseFloat(cursor)))
            : eq(tasks.userId, ctx.user.id)
        )
        .orderBy(asc(tasks.position))
        .limit(limit + 1)

      const hasMore = rows.length > limit
      const items = hasMore ? rows.slice(0, -1) : rows
      const nextCursor = hasMore ? String(items[items.length - 1]?.position) : undefined

      return { items, nextCursor }
    }),

  create: protectedProcedure
    .input(createTaskSchema)
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.TASK_WRITE, `task:create:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "task_create", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      // Cap recurring tasks at 20
      if (input.recurrence && input.recurrence !== "none") {
        const [{ count }] = await ctx.db
          .select({ count: sql<number>`count(*)` })
          .from(tasks)
          .where(and(eq(tasks.userId, ctx.user.id), ne(tasks.recurrence, "none")))
        if (count >= 20) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Maximum 20 recurring tasks reached" })
        }
      }

      const [column] = await ctx.db.select().from(columns)
        .where(and(eq(columns.id, input.columnId), eq(columns.userId, ctx.user.id)))
        .limit(1)
      if (!column) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Column not found" })
      }
      const now = new Date()
      return ctx.db.insert(tasks).values({
        id: nanoid(),
        userId: ctx.user.id,
        title: input.title,
        description: input.description,
        columnId: input.columnId,
        position: input.position,
        pomodorosEstimate: input.pomodorosEstimate ?? 1,
        pomodorosCompleted: 0,
        dueDate: input.dueDate ?? null,
        recurrence: input.recurrence ?? "none",
        createdAt: now,
        updatedAt: now,
      }).returning()
    }),

  update: protectedProcedure
    .input(updateTaskSchema)
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.TASK_WRITE, `task:update:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "task_update", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      const { id, ...rest } = input
      if (rest.columnId) {
        const [col] = await ctx.db.select({ id: columns.id }).from(columns)
          .where(and(eq(columns.id, rest.columnId), eq(columns.userId, ctx.user.id)))
          .limit(1)
        if (!col) throw new TRPCError({ code: "FORBIDDEN", message: "Column not found" })
      }
      const result = await ctx.db.update(tasks)
        .set({ ...rest, updatedAt: new Date() })
        .where(and(eq(tasks.id, id), eq(tasks.userId, ctx.user.id)))
        .returning()
      return assertFound(result, "Task")
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.TASK_WRITE, `task:delete:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "task_delete", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      const result = await ctx.db.delete(tasks)
        .where(and(eq(tasks.id, input.id), eq(tasks.userId, ctx.user.id)))
        .returning()
      return assertFound(result, "Task")
    }),

  move: protectedProcedure
    .input(moveTaskSchema)
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db.update(tasks)
        .set({ columnId: input.columnId, position: input.position, updatedAt: new Date() })
        .where(and(eq(tasks.id, input.id), eq(tasks.userId, ctx.user.id)))
        .returning()
      return assertFound(result, "Task")
    }),

  processRecurring: protectedProcedure.mutation(async ({ ctx }) => {
    const rl = checkRateLimit(POLICIES.TASK_WRITE, `task:recurring:${ctx.user.id}`)
    if (!rl.allowed) {
      auditLog("rate_limit_hit", { action: "task_recurring", userId: ctx.user.id })
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
    }

    const now = new Date()
    const recurring = await ctx.db.select().from(tasks)
      .where(and(
        eq(tasks.userId, ctx.user.id),
        ne(tasks.recurrence, "none"),
      ))

    const userColumns = await ctx.db.select().from(columns)
      .where(eq(columns.userId, ctx.user.id))
      .orderBy(asc(columns.position))
      .limit(1)
    const firstColumn = userColumns[0]

    const toReset: string[] = []
    if (firstColumn) {
      for (const task of recurring) {
        const updatedAt = new Date(task.updatedAt)
        const needsReset = task.recurrence === "daily"
          ? !isSameDay(updatedAt, now)
          : task.recurrence === "weekly"
            ? !isSameWeek(updatedAt, now)
            : false

        if (needsReset) toReset.push(task.id)
      }
    }
    if (toReset.length > 0) {
      await ctx.db.update(tasks)
        .set({
          pomodorosCompleted: 0,
          columnId: firstColumn!.id,
          updatedAt: now,
        })
        .where(and(eq(tasks.userId, ctx.user.id), inArray(tasks.id, toReset)))
    }
    return { processed: toReset.length }
  }),

  getByDateRange: protectedProcedure
    .input(z.object({
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (expected YYYY-MM-DD)"),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (expected YYYY-MM-DD)"),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.db.select().from(tasks)
        .where(and(
          eq(tasks.userId, ctx.user.id),
          gte(tasks.dueDate, input.startDate),
          lte(tasks.dueDate, input.endDate),
        ))
        .orderBy(asc(tasks.dueDate), asc(tasks.position))
    }),
})
