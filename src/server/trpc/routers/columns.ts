import { z } from "zod"
import { eq, and, asc } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure, rateLimitedProcedure } from "../context"
import { columns, tasks } from "@/server/db/schema"
import { createColumnSchema, updateColumnSchema } from "@/lib/validators/column"
import { POLICIES } from "@/server/lib/rate-limit-policy"
import { assertFound } from "@/server/lib/ownership"
import { createDefaultColumns } from "@/server/lib/defaults"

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

    const defaults = createDefaultColumns(ctx.user.id)

    for (const col of defaults) {
      await ctx.db.insert(columns).values(col)
    }
    return ctx.db.select().from(columns)
      .where(eq(columns.userId, ctx.user.id))
      .orderBy(columns.position)
  }),

  create: rateLimitedProcedure(POLICIES.COLUMN_WRITE, "column:create")
    .input(createColumnSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.insert(columns).values({
        ...input,
        userId: ctx.user.id,
      }).returning()
    }),

  update: rateLimitedProcedure(POLICIES.COLUMN_WRITE, "column:update")
    .input(updateColumnSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input
      const result = await ctx.db.update(columns)
        .set(rest)
        .where(and(eq(columns.id, id), eq(columns.userId, ctx.user.id)))
        .returning()
      return assertFound(result, "Column")
    }),

  delete: rateLimitedProcedure(POLICIES.COLUMN_WRITE, "column:delete")
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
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
