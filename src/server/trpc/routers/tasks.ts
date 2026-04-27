import { z } from "zod"
import { eq, and, asc, gt } from "drizzle-orm"
import { nanoid } from "nanoid"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { tasks, columns } from "@/server/db/schema"
import { createTaskSchema, updateTaskSchema, moveTaskSchema } from "@/lib/validators/task"

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 200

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
      const column = await ctx.db.select().from(columns)
        .where(and(eq(columns.id, input.columnId), eq(columns.userId, ctx.user.id)))
        .get()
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
        createdAt: now,
        updatedAt: now,
      }).returning()
    }),

  update: protectedProcedure
    .input(updateTaskSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input
      return ctx.db.update(tasks)
        .set({ ...rest, updatedAt: new Date() })
        .where(and(eq(tasks.id, id), eq(tasks.userId, ctx.user.id)))
        .returning()
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.delete(tasks)
        .where(and(eq(tasks.id, input.id), eq(tasks.userId, ctx.user.id)))
    }),

  move: protectedProcedure
    .input(moveTaskSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.update(tasks)
        .set({ columnId: input.columnId, position: input.position, updatedAt: new Date() })
        .where(and(eq(tasks.id, input.id), eq(tasks.userId, ctx.user.id)))
        .returning()
    }),
})
