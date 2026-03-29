import { z } from "zod"
import { eq, and } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { columns } from "@/server/db/schema"
import { createColumnSchema, updateColumnSchema } from "@/lib/validators/column"

export const columnsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(columns)
      .where(eq(columns.userId, ctx.user.id))
      .orderBy(columns.position)
  }),

  upsertDefault: protectedProcedure.mutation(async ({ ctx }) => {
    const existing = await ctx.db.select().from(columns)
      .where(eq(columns.userId, ctx.user.id))
      .all()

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
      return ctx.db.insert(columns).values({
        ...input,
        userId: ctx.user.id,
      }).returning()
    }),

  update: protectedProcedure
    .input(updateColumnSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input
      return ctx.db.update(columns)
        .set(rest)
        .where(and(eq(columns.id, id), eq(columns.userId, ctx.user.id)))
        .returning()
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.delete(columns)
        .where(and(eq(columns.id, input.id), eq(columns.userId, ctx.user.id)))
    }),
})
