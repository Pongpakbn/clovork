import { z } from "zod"
import { nanoid } from "nanoid"
import { eq, and, gte, lte, sql } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { sessions, tasks, dailyStats, plants } from "@/server/db/schema"
import { startSessionSchema, completeSessionSchema } from "@/lib/validators/session"
import { checkAndUnlockAchievements } from "./achievements"

const PLANT_TYPES = ["tree", "flower", "bush", "succulent"] as const

export const sessionsRouter = router({
  start: protectedProcedure
    .input(startSessionSchema)
    .mutation(async ({ ctx, input }) => {
      if (input.taskId) {
        const task = await ctx.db.select().from(tasks)
          .where(and(eq(tasks.id, input.taskId), eq(tasks.userId, ctx.user.id)))
          .get()
        if (!task) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" })
        }
      }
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

      if (session.taskId && session.type === "work") {
        await ctx.db.transaction(async (tx) => {
          await tx.update(sessions)
            .set({ completed: true, completedAt: now })
            .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))

          await tx.update(tasks)
            .set({ pomodorosCompleted: sql`${tasks.pomodorosCompleted} + 1` })
            .where(and(eq(tasks.id, session.taskId!), eq(tasks.userId, ctx.user.id)))

          const today = now.toISOString().split("T")[0]
          const statId = `${ctx.user.id}_${today}`
          const existing = await tx.select().from(dailyStats)
            .where(and(eq(dailyStats.id, statId), eq(dailyStats.userId, ctx.user.id)))
            .get()

          if (existing) {
            await tx.update(dailyStats)
              .set({
                totalPomodoros: existing.totalPomodoros + 1,
                totalWorkMinutes: existing.totalWorkMinutes + session.durationMinutes,
              })
              .where(and(eq(dailyStats.id, statId), eq(dailyStats.userId, ctx.user.id)))
          } else {
            await tx.insert(dailyStats).values({
              id: statId,
              userId: ctx.user.id,
              date: today,
              totalPomodoros: 1,
              totalWorkMinutes: session.durationMinutes,
            })
          }

          const existingPlants = await tx.select({ position: plants.position }).from(plants)
            .where(eq(plants.userId, ctx.user.id))
          const usedPositions = new Set(existingPlants.map(p => p.position))
          let position = 0
          for (let i = 0; i < 12; i++) {
            if (!usedPositions.has(i)) { position = i; break }
          }
          const type = PLANT_TYPES[Math.floor(Math.random() * PLANT_TYPES.length)]
          await tx.insert(plants).values({
            id: nanoid(),
            userId: ctx.user.id,
            type,
            plantedAt: now,
            wateredAt: now,
            stage: 1,
            position,
          })
        })

        await checkAndUnlockAchievements(ctx.db, ctx.user.id)
      } else {
        await ctx.db.update(sessions)
          .set({ completed: true, completedAt: now })
          .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))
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

  exportCSV: protectedProcedure
    .input(z.object({
      from: z.string().optional(),
      to: z.string().optional(),
    }).optional())
    .mutation(async ({ ctx, input }) => {
      const conditions = [eq(sessions.userId, ctx.user.id)]

      let fromDate: Date | undefined
      let toDate: Date | undefined

      if (input?.from) {
        fromDate = new Date(input.from)
        if (isNaN(fromDate.getTime())) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid 'from' date" })
        conditions.push(gte(sessions.startedAt, fromDate))
      }
      if (input?.to) {
        toDate = new Date(input.to)
        if (isNaN(toDate.getTime())) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid 'to' date" })
        toDate.setHours(23, 59, 59, 999)
        conditions.push(lte(sessions.startedAt, toDate))
      }

      const rows = await ctx.db.select().from(sessions)
        .where(and(...conditions))
        .orderBy(sessions.startedAt)

      const header = "date,task_id,type,duration_minutes,completed,started_at,completed_at\n"
      const escapeCsvField = (v: unknown): string => {
        const s = v == null ? "" : String(v)
        if (s.includes(",") || s.includes("\n") || s.includes('"')) {
          return `"${s.replace(/"/g, '""')}"`
        }
        return s
      }
      const body = rows.map(r =>
        [new Date(r.startedAt).toISOString().split("T")[0], r.taskId ?? "", r.type, r.durationMinutes, r.completed, r.startedAt?.toISOString() ?? "", r.completedAt?.toISOString() ?? ""]
          .map(escapeCsvField)
          .join(",")
      ).join("\n")

      return { csv: header + body }
    }),
})
