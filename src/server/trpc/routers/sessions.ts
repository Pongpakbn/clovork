import { z } from "zod"
import { nanoid } from "nanoid"
import { eq, and, gte, lte, sql } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { sessions, tasks, dailyStats } from "@/server/db/schema"
import { startSessionSchema, completeSessionSchema } from "@/lib/validators/session"

export const sessionsRouter = router({
  start: protectedProcedure
    .input(startSessionSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.insert(sessions).values({
        id: nanoid(),
        userId: ctx.user.id,
        taskId: input.taskId,
        type: input.type,
        durationMinutes: input.durationMinutes,
        startedAt: new Date(),
        completed: false,
      }).returning()
    }),

  complete: protectedProcedure
    .input(completeSessionSchema)
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.select().from(sessions)
        .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))
        .get()
      if (!session) return null

      const now = new Date()

      await ctx.db.update(sessions)
        .set({ completed: true, completedAt: now })
        .where(eq(sessions.id, input.id))

      if (session.taskId && session.type === "work") {
        await ctx.db.update(tasks)
          .set({ pomodorosCompleted: sql`${tasks.pomodorosCompleted} + 1` })
          .where(and(eq(tasks.id, session.taskId), eq(tasks.userId, ctx.user.id)))

        const today = now.toISOString().split("T")[0]
        const statId = `${ctx.user.id}_${today}`
        const existing = await ctx.db.select().from(dailyStats)
          .where(and(eq(dailyStats.id, statId), eq(dailyStats.userId, ctx.user.id)))
          .get()

        if (existing) {
          await ctx.db.update(dailyStats)
            .set({
              totalPomodoros: existing.totalPomodoros + 1,
              totalWorkMinutes: existing.totalWorkMinutes + session.durationMinutes,
            })
            .where(and(eq(dailyStats.id, statId), eq(dailyStats.userId, ctx.user.id)))
        } else {
          await ctx.db.insert(dailyStats).values({
            id: statId,
            userId: ctx.user.id,
            date: today,
            totalPomodoros: 1,
            totalWorkMinutes: session.durationMinutes,
          })
        }
      }

      return ctx.db.select().from(sessions).where(eq(sessions.id, input.id)).get()
    }),

  list: protectedProcedure
    .input(z.object({
      taskId: z.string().optional(),
      date: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      if (!input) {
        return ctx.db.select().from(sessions).where(eq(sessions.userId, ctx.user.id))
      }

      const conditions = [eq(sessions.userId, ctx.user.id)]
      if (input.taskId) conditions.push(eq(sessions.taskId, input.taskId))
      if (input.date) {
        const start = new Date(input.date)
        start.setHours(0, 0, 0, 0)
        const end = new Date(input.date)
        end.setHours(23, 59, 59, 999)
        conditions.push(gte(sessions.startedAt, start))
        conditions.push(lte(sessions.startedAt, end))
      }

      return ctx.db.select().from(sessions).where(and(...conditions))
    }),

  listToday: protectedProcedure.query(async ({ ctx }) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    return ctx.db.select().from(sessions)
      .where(and(
        eq(sessions.userId, ctx.user.id),
        gte(sessions.startedAt, today),
        lte(sessions.startedAt, tomorrow)
      ))
      .orderBy(sessions.startedAt)
  }),
})
