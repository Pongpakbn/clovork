import { z } from "zod"
import { nanoid } from "nanoid"
import { eq, and, gte, lte, sql } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { sessions, tasks, dailyStats, tags } from "@/server/db/schema"
import { startSessionSchema, completeSessionSchema } from "@/lib/validators/session"
import { checkAndUnlockAchievements, BADGES } from "./achievements"
import { getLocalDateStr } from "@/lib/utils"
import { POLICIES, checkRateLimit } from "@/server/lib/rate-limit-policy"
import { auditLog } from "@/server/lib/audit-log"

export const sessionsRouter = router({
  start: protectedProcedure
    .input(startSessionSchema)
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.SESSION_WRITE, `session:start:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "session_start", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      if (input.taskId) {
        const [task] = await ctx.db.select().from(tasks)
          .where(and(eq(tasks.id, input.taskId), eq(tasks.userId, ctx.user.id)))
          .limit(1)
        if (!task) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" })
        }
      }
      if (input.tagId) {
        const [tag] = await ctx.db.select().from(tags)
          .where(and(eq(tags.id, input.tagId), eq(tags.userId, ctx.user.id)))
          .limit(1)
        if (!tag) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Tag not found" })
        }
      }
      return ctx.db.insert(sessions).values({
        id: nanoid(),
        userId: ctx.user.id,
        taskId: input.taskId,
        tagId: input.tagId,
        type: input.type,
        durationMinutes: input.durationMinutes,
        startedAt: new Date(),
        completed: false,
      }).returning()
    }),

  complete: protectedProcedure
    .input(completeSessionSchema)
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.SESSION_WRITE, `session:complete:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "session_complete", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      const [session] = await ctx.db.select().from(sessions)
        .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))
        .limit(1)
      if (!session) return null

      // Idempotent: already completed sessions return as-is
      if (session.completed) return { session, earnedBadges: [] }

      const now = new Date()
      let earnedBadges: typeof BADGES[number][] = []

      if (session.type === "work") {
        await ctx.db.transaction(async (tx) => {
          await tx.update(sessions)
            .set({ completed: true, completedAt: now })
            .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))

          if (session.taskId) {
            await tx.update(tasks)
              .set({ pomodorosCompleted: sql`${tasks.pomodorosCompleted} + 1` })
              .where(and(eq(tasks.id, session.taskId!), eq(tasks.userId, ctx.user.id)))
          }

          const today = getLocalDateStr(now)
          const statId = `${ctx.user.id}_${today}`

          // Atomic upsert — prevents double count on concurrent retries
          await tx.insert(dailyStats).values({
            id: statId,
            userId: ctx.user.id,
            date: today,
            totalPomodoros: 1,
            totalWorkMinutes: session.durationMinutes,
          }).onConflictDoUpdate({
            target: dailyStats.id,
            set: {
              totalPomodoros: sql`${dailyStats.totalPomodoros} + 1`,
              totalWorkMinutes: sql`${dailyStats.totalWorkMinutes} + ${session.durationMinutes}`,
            },
          })
        })

        const newBadgeIds = await checkAndUnlockAchievements(ctx.db, ctx.user.id)
        earnedBadges = newBadgeIds.map((id: string) => BADGES.find(b => b.id === id)!).filter(Boolean)
      } else {
        await ctx.db.update(sessions)
          .set({ completed: true, completedAt: now })
          .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))
      }

      const [updated] = await ctx.db.select().from(sessions).where(eq(sessions.id, input.id)).limit(1)
      return { session: updated ?? null, earnedBadges }
    }),

  abandon: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit(POLICIES.SESSION_WRITE, `session:abandon:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "session_abandon", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

      return ctx.db.delete(sessions)
        .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))
    }),

  addNote: protectedProcedure
    .input(z.object({
      id: z.string(),
      note: z.string().max(500).optional(),
      mood: z.string().max(10).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.update(sessions)
        .set({ note: input.note, mood: input.mood })
        .where(and(eq(sessions.id, input.id), eq(sessions.userId, ctx.user.id)))
    }),

  list: protectedProcedure
    .input(z.object({
      taskId: z.string().optional(),
      date: z.string().optional(),
      cursor: z.string().optional(),
      limit: z.number().min(1).max(200).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const limit = input?.limit ?? 50
      const conditions = [eq(sessions.userId, ctx.user.id)]

      if (input?.taskId) conditions.push(eq(sessions.taskId, input.taskId))
      if (input?.date) {
        const d = new Date(input.date)
        if (!isNaN(d.getTime())) {
          const start = new Date(d)
          start.setHours(0, 0, 0, 0)
          const end = new Date(d)
          end.setHours(23, 59, 59, 999)
          conditions.push(gte(sessions.startedAt, start))
          conditions.push(lte(sessions.startedAt, end))
        }
      }
      if (input?.cursor) {
        const cursorDate = new Date(input.cursor)
        if (!isNaN(cursorDate.getTime())) {
          conditions.push(lte(sessions.startedAt, cursorDate))
        }
      }

      const rows = await ctx.db.select().from(sessions)
        .where(and(...conditions))
        .orderBy(sessions.startedAt)
        .limit(limit + 1)

      const hasMore = rows.length > limit
      const items = hasMore ? rows.slice(0, -1) : rows
      const lastItem = items[items.length - 1]
      const nextCursor = hasMore && lastItem ? lastItem.startedAt.toISOString() : undefined

      return { items, nextCursor }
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

  getByDateRange: protectedProcedure
    .input(z.object({
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
    }))
    .query(async ({ ctx, input }) => {
      const start = new Date(input.startDate)
      start.setHours(0, 0, 0, 0)
      const end = new Date(input.endDate)
      end.setHours(23, 59, 59, 999)

      return ctx.db.select({
        id: sessions.id,
        type: sessions.type,
        durationMinutes: sessions.durationMinutes,
        completed: sessions.completed,
        startedAt: sessions.startedAt,
        completedAt: sessions.completedAt,
        taskId: sessions.taskId,
      }).from(sessions)
        .where(and(
          eq(sessions.userId, ctx.user.id),
          eq(sessions.completed, true),
          gte(sessions.startedAt, start),
          lte(sessions.startedAt, end),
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
