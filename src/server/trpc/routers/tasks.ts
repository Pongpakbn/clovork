import { z } from "zod"
import { eq, and } from "drizzle-orm"
import { nanoid } from "nanoid"
import { router, protectedProcedure } from "../context"
import { tasks } from "@/server/db/schema"
import { createTaskSchema, updateTaskSchema, moveTaskSchema } from "@/lib/validators/task"

export const tasksRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(tasks).where(eq(tasks.userId, ctx.user.id)).orderBy(tasks.position)
  }),

  create: protectedProcedure
    .input(createTaskSchema)
    .mutation(async ({ ctx, input }) => {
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
