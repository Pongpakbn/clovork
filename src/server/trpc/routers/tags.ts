import { z } from "zod"
import { eq, and } from "drizzle-orm"
import { nanoid } from "nanoid"
import { router, protectedProcedure } from "../context"
import { tags, taskTags } from "@/server/db/schema"

export const tagsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(tags)
      .where(eq(tags.userId, ctx.user.id))
      .orderBy(tags.name)
  }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(20),
      color: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.insert(tags).values({
        id: nanoid(),
        userId: ctx.user.id,
        name: input.name,
        color: input.color,
      }).returning()
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.string(),
      name: z.string().min(1).max(20).optional(),
      color: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input
      return ctx.db.update(tags)
        .set(rest)
        .where(and(eq(tags.id, id), eq(tags.userId, ctx.user.id)))
        .returning()
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Delete all task_tags for this tag first
      await ctx.db.delete(taskTags)
        .where(eq(taskTags.tagId, input.id))
      return ctx.db.delete(tags)
        .where(and(eq(tags.id, input.id), eq(tags.userId, ctx.user.id)))
    }),

  getForTask: protectedProcedure
    .input(z.object({ taskId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.select({
        id: tags.id,
        name: tags.name,
        color: tags.color,
      }).from(taskTags)
        .innerJoin(tags, eq(taskTags.tagId, tags.id))
        .where(eq(taskTags.taskId, input.taskId))
    }),

  setForTask: protectedProcedure
    .input(z.object({
      taskId: z.string(),
      tagIds: z.array(z.string()),
    }))
    .mutation(async ({ ctx, input }) => {
      // Delete existing tags for this task
      await ctx.db.delete(taskTags)
        .where(eq(taskTags.taskId, input.taskId))
      // Insert new tags
      for (const tagId of input.tagIds) {
        await ctx.db.insert(taskTags).values({
          taskId: input.taskId,
          tagId,
        })
      }
      return { ok: true }
    }),
})
