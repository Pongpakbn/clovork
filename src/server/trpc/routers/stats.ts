import { eq, gte, and } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { dailyStats } from "@/server/db/schema"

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
    const days: { date: string; totalPomodoros: number }[] = []
    for (let i = 59; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().split("T")[0]
      const statId = `${ctx.user.id}_${dateStr}`
      const stat = await ctx.db.select({
        totalPomodoros: dailyStats.totalPomodoros,
      }).from(dailyStats)
        .where(and(eq(dailyStats.id, statId), eq(dailyStats.userId, ctx.user.id)))
        .get()
      days.push({ date: dateStr, totalPomodoros: stat?.totalPomodoros ?? 0 })
    }

    let streak = 0
    const today = new Date().toISOString().split("T")[0]
    const hasSessionsToday = days.find(d => d.date === today)?.totalPomodoros ?? 0
    const startIndex = hasSessionsToday > 0 ? days.length - 1 : days.length - 2

    for (let i = startIndex; i >= 0; i--) {
      if (days[i] && days[i].totalPomodoros > 0) {
        streak++
      } else {
        break
      }
    }

    if (hasSessionsToday > 0) {
      streak = Math.max(streak, 1)
    }

    return { streak, hasSessionsToday: hasSessionsToday > 0 }
  }),
})
