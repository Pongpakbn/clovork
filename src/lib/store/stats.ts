import { listDailyStats, listSessions, listTags } from "./collections"
import type { DailyStat } from "./types"
import { computeStreak } from "@/lib/streak"
import { getLocalDateStr } from "@/lib/utils"

const ZERO = (date: string): DailyStat => ({ date, totalPomodoros: 0, totalWorkMinutes: 0 })

export function getToday(): DailyStat {
  const today = getLocalDateStr()
  return listDailyStats().find((s) => s.date === today) ?? ZERO(today)
}

export function getWeek(): DailyStat[] {
  const today = new Date()
  const byDate = new Map(listDailyStats().map((s) => [s.date, s]))
  const out: DailyStat[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const dateStr = getLocalDateStr(d)
    out.push(byDate.get(dateStr) ?? ZERO(dateStr))
  }
  return out
}

export function getStreak() {
  const sessionDates = new Set(
    listDailyStats().filter((s) => s.totalPomodoros > 0).map((s) => s.date)
  )
  return computeStreak(sessionDates)
}

export function getMonth(year?: number, month?: number): DailyStat[] {
  const now = new Date()
  const y = year ?? now.getFullYear()
  const m = month ?? now.getMonth()
  const lastDay = new Date(y, m + 1, 0).getDate()
  const byDate = new Map(listDailyStats().map((s) => [s.date, s]))
  return Array.from({ length: lastDay }, (_, i) => {
    const d = new Date(y, m, i + 1)
    const dateStr = getLocalDateStr(d)
    return byDate.get(dateStr) ?? ZERO(dateStr)
  })
}

export function getYear(year?: number) {
  const now = new Date()
  const y = year ?? now.getFullYear()
  const byMonth: Record<number, { totalPomodoros: number; totalWorkMinutes: number }> = {}
  for (let m = 0; m < 12; m++) byMonth[m] = { totalPomodoros: 0, totalWorkMinutes: 0 }
  for (const row of listDailyStats()) {
    const d = new Date(row.date)
    if (d.getFullYear() === y) {
      const m = d.getMonth()
      byMonth[m].totalPomodoros += row.totalPomodoros
      byMonth[m].totalWorkMinutes += row.totalWorkMinutes
    }
  }
  return Object.entries(byMonth).map(([m, data]) => ({
    month: parseInt(m, 10),
    year: y,
    ...data,
  }))
}

export function getWeekReview() {
  const today = new Date()
  const weekAgo = new Date(today)
  weekAgo.setDate(weekAgo.getDate() - 6)
  weekAgo.setHours(0, 0, 0, 0)
  const weekAgoStr = getLocalDateStr(weekAgo)

  const rows = listDailyStats()
    .filter((s) => s.date >= weekAgoStr)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  const totalPomodoros = rows.reduce((sum, r) => sum + r.totalPomodoros, 0)
  const totalMinutes = rows.reduce((sum, r) => sum + r.totalWorkMinutes, 0)
  const daysWithSessions = rows.filter((r) => r.totalPomodoros > 0).length
  const bestDay = rows.length > 0
    ? rows.reduce((best, r) => (r.totalPomodoros > best.totalPomodoros ? r : best), rows[0])
    : null

  // Peak hour from completed work sessions started in the last 7 days (local clock).
  const weekAgoMs = weekAgo.getTime()
  const workSessions = listSessions().filter(
    (s) => s.completed && s.type === "work" && new Date(s.startedAt).getTime() >= weekAgoMs
  )
  const hourCounts = new Map<number, number>()
  for (const s of workSessions) {
    const h = new Date(s.startedAt).getHours()
    hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1)
  }
  let peakHour: number | null = null
  let peakCount = 0
  for (const [h, c] of hourCounts) {
    if (c > peakCount) {
      peakCount = c
      peakHour = h
    }
  }
  const peakHourLabel =
    peakHour !== null
      ? `${String(peakHour).padStart(2, "0")}:00 - ${String(peakHour + 1).padStart(2, "0")}:00`
      : null

  // Previous-week comparison.
  const prevWeekEnd = new Date(weekAgo)
  prevWeekEnd.setDate(prevWeekEnd.getDate() - 1)
  const prevWeekStart = new Date(prevWeekEnd)
  prevWeekStart.setDate(prevWeekStart.getDate() - 6)
  const prevRows = listDailyStats().filter(
    (s) => s.date >= getLocalDateStr(prevWeekStart) && s.date <= getLocalDateStr(prevWeekEnd)
  )
  const prevTotalPomodoros = prevRows.reduce((sum, r) => sum + r.totalPomodoros, 0)
  const prevTotalMinutes = prevRows.reduce((sum, r) => sum + r.totalWorkMinutes, 0)
  const prevDaysActive = prevRows.filter((r) => r.totalPomodoros > 0).length

  const pomodoroChange =
    prevTotalPomodoros > 0
      ? Math.round(((totalPomodoros - prevTotalPomodoros) / prevTotalPomodoros) * 100)
      : totalPomodoros > 0 ? 100 : 0
  const minutesChange =
    prevTotalMinutes > 0
      ? Math.round(((totalMinutes - prevTotalMinutes) / prevTotalMinutes) * 100)
      : totalMinutes > 0 ? 100 : 0

  return {
    totalPomodoros,
    totalMinutes,
    daysWithSessions,
    avgPerDay: daysWithSessions > 0 ? Math.round((totalPomodoros / daysWithSessions) * 10) / 10 : 0,
    bestDay: bestDay ? { date: bestDay.date, pomodoros: bestDay.totalPomodoros } : null,
    peakHourLabel,
    dailyBreakdown: rows,
    comparison: {
      pomodoroChange,
      minutesChange,
      prevPomodoros: prevTotalPomodoros,
      prevMinutes: prevTotalMinutes,
      prevDaysActive,
    },
  }
}

export function getTagDistribution() {
  const now = new Date()
  const weekAgo = new Date(now)
  weekAgo.setDate(weekAgo.getDate() - 6)
  weekAgo.setHours(0, 0, 0, 0)
  const weekAgoMs = weekAgo.getTime()

  const tags = new Map(listTags().map((t) => [t.id, t]))
  const work = listSessions().filter(
    (s) => s.completed && s.type === "work" && new Date(s.startedAt).getTime() >= weekAgoMs
  )

  const byTag = new Map<string, number>()
  let untaggedMinutes = 0
  for (const s of work) {
    const mins = s.durationMinutes
    if (s.tagId && tags.has(s.tagId)) {
      byTag.set(s.tagId, (byTag.get(s.tagId) ?? 0) + mins)
    } else {
      untaggedMinutes += mins
    }
  }

  const result: { tagId: string | null; name: string; color: string; minutes: number }[] = []
  for (const [tagId, minutes] of byTag) {
    const t = tags.get(tagId)!
    result.push({ tagId, name: t.name, color: t.color ?? "#888", minutes })
  }
  if (untaggedMinutes > 0) {
    result.push({ tagId: null, name: "Untagged", color: "#9ca3af", minutes: untaggedMinutes })
  }
  return result
}
