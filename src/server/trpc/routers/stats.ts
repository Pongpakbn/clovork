import { z } from "zod"
import { eq, gte, and, lte, sql } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { dailyStats, sessions, tags } from "@/server/db/schema"
import { computeStreak } from "@/server/lib/streak"
import { getLocalDateStr } from "@/lib/utils"

export const statsRouter = router({
  getToday: protectedProcedure.query(async ({ ctx }) => {
    const today = getLocalDateStr()
    const statId = `${ctx.user.id}_${today}`
    const [existing] = await ctx.db.select().from(dailyStats)
      .where(and(eq(dailyStats.id, statId), eq(dailyStats.userId, ctx.user.id)))
      .limit(1)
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

    const todayStr = getLocalDateStr(today)
    const stats = await ctx.db.select().from(dailyStats)
      .where(and(
        eq(dailyStats.userId, ctx.user.id),
        gte(dailyStats.date, getLocalDateStr(weekAgo)),
        lte(dailyStats.date, todayStr)
      ))
      .orderBy(dailyStats.date)

    const result = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const dateStr = getLocalDateStr(d)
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
    const sixtyDaysAgoStr = getLocalDateStr(sixtyDaysAgo)

    const todayStr = getLocalDateStr(new Date())
    const rows = await ctx.db.select({
      date: dailyStats.date,
      totalPomodoros: dailyStats.totalPomodoros,
    }).from(dailyStats)
      .where(and(
        eq(dailyStats.userId, ctx.user.id),
        gte(dailyStats.date, sixtyDaysAgoStr),
        lte(dailyStats.date, todayStr)
      ))
      .orderBy(dailyStats.date)

    // Build a set of dates with sessions for O(1) lookup
    const sessionDates = new Set(rows.map(r => r.date))
    return computeStreak(sessionDates)
  }),

  getMonth: protectedProcedure
    .input(z.object({ year: z.number().optional(), month: z.number().min(0).max(11).optional() }))
    .query(async ({ ctx, input }) => {
      const now = new Date()
      const year = input.year ?? now.getFullYear()
      const month = input.month ?? now.getMonth() // 0-indexed

      const startDate = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      const startDateStr = getLocalDateStr(startDate)
      const endDateStr = getLocalDateStr(lastDay)

      const rows = await ctx.db.select().from(dailyStats)
        .where(and(
          eq(dailyStats.userId, ctx.user.id),
          gte(dailyStats.date, startDateStr),
          lte(dailyStats.date, endDateStr)
        ))

      const byDate = new Map(rows.map(r => [r.date, r]))

      // Fill all days in the month
      return Array.from({ length: lastDay.getDate() }, (_, i) => {
        const d = new Date(year, month, i + 1)
        const dateStr = getLocalDateStr(d)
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
    const weekAgoStr = getLocalDateStr(weekAgo)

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

    // Best hour from sessions — aggregated at DB level
    const peakRows = await ctx.db.select({
      hour: sql<number>`extract(hour from ${sessions.startedAt} at time zone current_setting('TIMEZONE'))`.as("hour"),
      count: sql<number>`count(*)`.as("count"),
    }).from(sessions)
      .where(and(
        eq(sessions.userId, ctx.user.id),
        eq(sessions.completed, true),
        eq(sessions.type, "work"),
        gte(sessions.startedAt, weekAgo)
      ))
      .groupBy(sql`extract(hour from ${sessions.startedAt} at time zone current_setting('TIMEZONE'))`)
      .orderBy(sql`count(*) desc`)
      .limit(1)
    const peakHourLabel = peakRows[0]
      ? `${String(peakRows[0].hour).padStart(2, "0")}:00 - ${String(peakRows[0].hour + 1).padStart(2, "0")}:00`
      : null

    // Previous week comparison
    const prevWeekEnd = new Date(weekAgo)
    prevWeekEnd.setDate(prevWeekEnd.getDate() - 1)
    const prevWeekStart = new Date(prevWeekEnd)
    prevWeekStart.setDate(prevWeekStart.getDate() - 6)
    const prevWeekStartStr = getLocalDateStr(prevWeekStart)
    const prevWeekEndStr = getLocalDateStr(prevWeekEnd)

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

    const conditions = and(
      eq(sessions.userId, ctx.user.id),
      eq(sessions.completed, true),
      eq(sessions.type, "work"),
      gte(sessions.startedAt, weekAgo),
    )

    const [taggedRows, untaggedRows] = await Promise.all([
      ctx.db.select({
        tagId: tags.id,
        tagName: tags.name,
        tagColor: tags.color,
        totalMinutes: sql<number>`sum(${sessions.durationMinutes})`,
      }).from(sessions)
        .innerJoin(tags, eq(sessions.tagId, tags.id))
        .where(conditions)
        .groupBy(tags.id, tags.name, tags.color),

      ctx.db.select({
        totalMinutes: sql<number>`coalesce(sum(${sessions.durationMinutes}), 0)`,
      }).from(sessions)
        .where(and(conditions, sql`${sessions.tagId} is null`)),
    ])

    const result: { tagId: string | null; name: string; color: string; minutes: number }[] = taggedRows.map(r => ({
      tagId: r.tagId,
      name: r.tagName,
      color: r.tagColor ?? "#888",
      minutes: r.totalMinutes,
    }))
    if (untaggedRows[0]?.totalMinutes > 0) {
      result.push({ tagId: null, name: "Untagged", color: "#9ca3af", minutes: untaggedRows[0].totalMinutes })
    }
    return result
  }),
})
