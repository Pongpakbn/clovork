import { z } from "zod"
import { nanoid } from "nanoid"
import { eq, and } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { templates, tasks } from "@/server/db/schema"

export const templatesRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(templates)
      .where(eq(templates.userId, ctx.user.id))
      .orderBy(templates.createdAt)
  }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(100),
      type: z.enum(["work", "short_break", "long_break"]),
      durationMinutes: z.number().min(1).max(120),
      taskId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (input.taskId) {
        const task = await ctx.db.select().from(tasks)
          .where(eq(tasks.id, input.taskId))
          .get()
        if (!task || task.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" })
        }
      }
      return ctx.db.insert(templates).values({
        id: nanoid(),
        userId: ctx.user.id,
        name: input.name,
        type: input.type,
        durationMinutes: input.durationMinutes,
        taskId: input.taskId ?? null,
        createdAt: new Date(),
      }).returning()
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.delete(templates)
        .where(and(eq(templates.id, input.id), eq(templates.userId, ctx.user.id)))
    }),
})
