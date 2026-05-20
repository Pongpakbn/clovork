import { z } from "zod"
import { eq, gte, and, lte, sql } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { dailyStats, sessions, tags } from "@/server/db/schema"
import { computeStreak } from "@/server/lib/streak"

export const statsRouter = router({
  getToday: protectedProcedure.query(async ({ ctx }) => {
    const today = new Date().toISOString().split("T")[0]
    const statId = `${ctx.user.id}_${today}`
    const existing = await ctx.db.select().from(dailyStats)
      .where(and(eq(dailyStats.id, statId), eq(dailyStats.userId, ctx.user.id)))
      .get()
    return existing ?? {
      id: statId,
      userId: ctx.user.id,
      date: today,
      totalPomodoros: 0,
      totalWorkMinutes: 0,
    }
  }),

  getWeek: protectedProcedure.query(async ({ ctx }) => {
    const today = new Date()
    const weekAgo = new Date(today)
    weekAgo.setDate(weekAgo.getDate() - 6)
    weekAgo.setHours(0, 0, 0, 0)

    const stats = await ctx.db.select().from(dailyStats)
      .where(and(
        eq(dailyStats.userId, ctx.user.id),
        gte(dailyStats.date, weekAgo.toISOString().split("T")[0])
      ))
      .orderBy(dailyStats.date)

    const result = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().split("T")[0]
      const found = stats.find(s => s.date === dateStr)
      result.push(found ?? {
        id: `${ctx.user.id}_${dateStr}`,
        userId: ctx.user.id,
        date: dateStr,
        totalPomodoros: 0,
        totalWorkMinutes: 0,
      })
    }
    return result
  }),

  getStreak: protectedProcedure.query(async ({ ctx }) => {
    // Single query: fetch last 60 days of stats
    const sixtyDaysAgo = new Date()
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 59)
    sixtyDaysAgo.setHours(0, 0, 0, 0)
    const sixtyDaysAgoStr = sixtyDaysAgo.toISOString().split("T")[0]

    const rows = await ctx.db.select({
      date: dailyStats.date,
      totalPomodoros: dailyStats.totalPomodoros,
    }).from(dailyStats)
      .where(and(
        eq(dailyStats.userId, ctx.user.id),
        gte(dailyStats.date, sixtyDaysAgoStr)
      ))
      .orderBy(dailyStats.date)

    // Build a set of dates with sessions for O(1) lookup
    const sessionDates = new Set(rows.map(r => r.date))
    return computeStreak(sessionDates)
  }),

  getMonth: protectedProcedure
    .input(z.object({ year: z.number().optional(), month: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      const now = new Date()
      const year = input.year ?? now.getFullYear()
      const month = input.month ?? now.getMonth() // 0-indexed
      if (month < 0 || month > 11) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Month must be 0-11" })
      }

      const startDate = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      const startDateStr = startDate.toISOString().split("T")[0]

      const rows = await ctx.db.select().from(dailyStats)
        .where(and(
          eq(dailyStats.userId, ctx.user.id),
          gte(dailyStats.date, startDateStr)
        ))

      const byDate = new Map(rows.map(r => [r.date, r]))

      // Fill all days in the month
      return Array.from({ length: lastDay.getDate() }, (_, i) => {
        const d = new Date(year, month, i + 1)
        const dateStr = d.toISOString().split("T")[0]
        const found = byDate.get(dateStr)
        return found ?? {
          id: `${ctx.user.id}_${dateStr}`,
          userId: ctx.user.id,
          date: dateStr,
          totalPomodoros: 0,
          totalWorkMinutes: 0,
        }
      })
    }),

  getYear: protectedProcedure
    .input(z.object({ year: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      const now = new Date()
      const year = input.year ?? now.getFullYear()

      const startDate = `${year}-01-01`
      const endDate = `${year}-12-31`

      const rows = await ctx.db.select().from(dailyStats)
        .where(and(
          eq(dailyStats.userId, ctx.user.id),
          gte(dailyStats.date, startDate),
          lte(dailyStats.date, endDate)
        ))

      // Group by month
      const byMonth: Record<number, { totalPomodoros: number; totalWorkMinutes: number }> = {}
      for (let m = 0; m < 12; m++) {
        byMonth[m] = { totalPomodoros: 0, totalWorkMinutes: 0 }
      }

      for (const row of rows) {
        const month = new Date(row.date).getMonth()
        byMonth[month].totalPomodoros += row.totalPomodoros
        byMonth[month].totalWorkMinutes += row.totalWorkMinutes
      }

      return Object.entries(byMonth).map(([m, data]) => ({
        month: parseInt(m),
        year,
        ...data,
      }))
    }),

  getWeekReview: protectedProcedure.query(async ({ ctx }) => {
    const today = new Date()
    const weekAgo = new Date(today)
    weekAgo.setDate(weekAgo.getDate() - 6)
    weekAgo.setHours(0, 0, 0, 0)
    const weekAgoStr = weekAgo.toISOString().split("T")[0]

    const rows = await ctx.db.select().from(dailyStats)
      .where(and(
        eq(dailyStats.userId, ctx.user.id),
        gte(dailyStats.date, weekAgoStr)
      ))
      .orderBy(dailyStats.date)

    const totalPomodoros = rows.reduce((sum, r) => sum + r.totalPomodoros, 0)
    const totalMinutes = rows.reduce((sum, r) => sum + r.totalWorkMinutes, 0)
    const daysWithSessions = rows.filter(r => r.totalPomodoros > 0).length

    // Best day
    const bestDay = rows.length > 0
      ? rows.reduce((best, r) => r.totalPomodoros > best.totalPomodoros ? r : best, rows[0])
      : null

    // Best hour from sessions
    const sessionHourCounts: Record<number, number> = {}
    const weekSessions = await ctx.db.select({ startedAt: sessions.startedAt, type: sessions.type })
      .from(sessions)
      .where(and(
        eq(sessions.userId, ctx.user.id),
        eq(sessions.completed, true),
        gte(sessions.startedAt, weekAgo)
      ))
    for (const s of weekSessions) {
      if (s.type === "work") {
        const h = new Date(s.startedAt).getHours()
        sessionHourCounts[h] = (sessionHourCounts[h] ?? 0) + 1
      }
    }
    const peakHour = Object.entries(sessionHourCounts)
      .sort((a, b) => b[1] - a[1])[0]
    const peakHourLabel = peakHour
      ? `${peakHour[0].padStart(2, "0")}:00 - ${(parseInt(peakHour[0]) + 1).toString().padStart(2, "0")}:00`
      : null

    // Previous week comparison
    const prevWeekEnd = new Date(weekAgo)
    prevWeekEnd.setDate(prevWeekEnd.getDate() - 1)
    const prevWeekStart = new Date(prevWeekEnd)
    prevWeekStart.setDate(prevWeekStart.getDate() - 6)
    const prevWeekStartStr = prevWeekStart.toISOString().split("T")[0]
    const prevWeekEndStr = prevWeekEnd.toISOString().split("T")[0]

    const prevRows = await ctx.db.select().from(dailyStats)
      .where(and(
        eq(dailyStats.userId, ctx.user.id),
        gte(dailyStats.date, prevWeekStartStr),
        lte(dailyStats.date, prevWeekEndStr)
      ))
    const prevTotalPomodoros = prevRows.reduce((sum, r) => sum + r.totalPomodoros, 0)
    const prevTotalMinutes = prevRows.reduce((sum, r) => sum + r.totalWorkMinutes, 0)
    const prevDaysWithSessions = prevRows.filter(r => r.totalPomodoros > 0).length

    const pomodoroChange = prevTotalPomodoros > 0
      ? Math.round(((totalPomodoros - prevTotalPomodoros) / prevTotalPomodoros) * 100)
      : totalPomodoros > 0 ? 100 : 0
    const minutesChange = prevTotalMinutes > 0
      ? Math.round(((totalMinutes - prevTotalMinutes) / prevTotalMinutes) * 100)
      : totalMinutes > 0 ? 100 : 0

    return {
      totalPomodoros,
      totalMinutes,
      daysWithSessions,
      avgPerDay: daysWithSessions > 0 ? Math.round(totalPomodoros / daysWithSessions * 10) / 10 : 0,
      bestDay: bestDay ? { date: bestDay.date, pomodoros: bestDay.totalPomodoros } : null,
      peakHourLabel,
      dailyBreakdown: rows,
      comparison: {
        pomodoroChange,
        minutesChange,
        prevPomodoros: prevTotalPomodoros,
        prevMinutes: prevTotalMinutes,
        prevDaysActive: prevDaysWithSessions,
      },
    }
  }),

  getTagDistribution: protectedProcedure.query(async ({ ctx }) => {
    const now = new Date()
    const weekAgo = new Date(now)
    weekAgo.setDate(weekAgo.getDate() - 6)
    weekAgo.setHours(0, 0, 0, 0)

    const rows = await ctx.db.select({
      tagId: sessions.tagId,
      tagName: tags.name,
      tagColor: tags.color,
      durationMinutes: sessions.durationMinutes,
    }).from(sessions)
      .leftJoin(tags, eq(sessions.tagId, tags.id))
      .where(and(
        eq(sessions.userId, ctx.user.id),
        eq(sessions.completed, true),
        eq(sessions.type, "work"),
        gte(sessions.startedAt, weekAgo),
      ))

    const grouped = new Map<string, { name: string; color: string; minutes: number }>()
    let untaggedMinutes = 0

    for (const row of rows) {
      if (row.tagId && row.tagName) {
        const existing = grouped.get(row.tagId)
        if (existing) {
          existing.minutes += row.durationMinutes
        } else {
          grouped.set(row.tagId, { name: row.tagName, color: row.tagColor ?? "#888", minutes: row.durationMinutes })
        }
      } else {
        untaggedMinutes += row.durationMinutes
      }
    }

    const result: { tagId: string | null; name: string; color: string; minutes: number }[] = Array.from(grouped.entries()).map(([id, data]) => ({
      tagId: id,
      ...data,
    }))
    if (untaggedMinutes > 0) {
      result.push({ tagId: null, name: "Untagged", color: "#9ca3af", minutes: untaggedMinutes })
    }
    return result
  }),
})
