import { nanoid } from "nanoid"
import { eq, and, gte, sql } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { achievements, dailyStats, sessions } from "@/server/db/schema"
import { POLICIES, checkRateLimit } from "@/server/lib/rate-limit-policy"
import { auditLog } from "@/server/lib/audit-log"

// Helper: compute local hour from stored timestamptz
const localHour = sql`extract(hour from ${sessions.completedAt} at time zone current_setting('TIMEZONE'))`

export const BADGES = [
  { id: "first_pomodoro",    name: "First Step",         description: "Complete your first pomodoro",  icon: "🌱" },
  { id: "streak_3",          name: "Getting Warmed Up",   description: "Maintain a 3-day streak",       icon: "🔥" },
  { id: "streak_7",          name: "Week Warrior",         description: "Maintain a 7-day streak",       icon: "⭐" },
  { id: "streak_30",         name: "Monthly Master",       description: "Maintain a 30-day streak",      icon: "🏆" },
  { id: "hundred_pomodoros", name: "Century",              description: "Complete 100 pomodoros",        icon: "💯" },
  { id: "early_bird",        name: "Early Bird",           description: "Complete a session before 7 AM", icon: "🐦" },
  { id: "night_owl",         name: "Night Owl",            description: "Complete a session after 11 PM",  icon: "🦉" },
] as const

// ---------------------------------------------------------------------------
// Shared badge-computation logic — usable from other routers
// Uses DB aggregation instead of fetching all rows
// ---------------------------------------------------------------------------

export async function checkAndUnlockAchievements(db: typeof import("@/server/db")["db"], userId: string) {
  const sixtyDaysAgo = new Date()
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 59)
  sixtyDaysAgo.setHours(0, 0, 0, 0)
  const sixtyDaysAgoStr = sixtyDaysAgo.toISOString().split("T")[0]

  // Run aggregation queries in parallel
  const [
    unlockedRows,
    recentStats,
    totalWorkRows,
    earlyBirdRows,
    nightOwlRows,
  ] = await Promise.all([
    // Already unlocked badges
    db.select({ badgeId: achievements.badgeId }).from(achievements)
      .where(eq(achievements.userId, userId)),

    // Last 60 days stats (for streak)
    db.select({ date: dailyStats.date, totalPomodoros: dailyStats.totalPomodoros })
      .from(dailyStats)
      .where(and(eq(dailyStats.userId, userId), gte(dailyStats.date, sixtyDaysAgoStr))),

    // Total completed work sessions count
    db.select({ count: sql<number>`count(*)` }).from(sessions)
      .where(and(eq(sessions.userId, userId), eq(sessions.type, "work"), eq(sessions.completed, true)))
      .limit(1),

    // Any session completed before 7 AM (local time)
    db.select({ id: sessions.id }).from(sessions)
      .where(and(
        eq(sessions.userId, userId),
        eq(sessions.completed, true),
        sql`${localHour} < 7`,
      )).limit(1),

    // Any session completed after 11 PM (local time)
    db.select({ id: sessions.id }).from(sessions)
      .where(and(
        eq(sessions.userId, userId),
        eq(sessions.completed, true),
        sql`${localHour} >= 23`,
      )).limit(1),
  ])

  const unlocked = new Set(unlockedRows.map(r => r.badgeId))
  const totalAllTimePomodoros = totalWorkRows[0]?.count ?? 0
  const sessionDates = new Set(recentStats.filter(s => s.totalPomodoros > 0).map(s => s.date))
  const { computeStreak } = await import("@/server/lib/streak")
  const { streak } = computeStreak(sessionDates)

  const toUnlock: string[] = []
  if (!unlocked.has("first_pomodoro")     && totalAllTimePomodoros >= 1)    toUnlock.push("first_pomodoro")
  if (!unlocked.has("streak_3")           && streak >= 3)                   toUnlock.push("streak_3")
  if (!unlocked.has("streak_7")           && streak >= 7)                   toUnlock.push("streak_7")
  if (!unlocked.has("streak_30")          && streak >= 30)                  toUnlock.push("streak_30")
  if (!unlocked.has("hundred_pomodoros")  && totalAllTimePomodoros >= 100)  toUnlock.push("hundred_pomodoros")
  if (!unlocked.has("early_bird")         && !!earlyBirdRows[0])            toUnlock.push("early_bird")
  if (!unlocked.has("night_owl")          && !!nightOwlRows[0])             toUnlock.push("night_owl")

  if (toUnlock.length === 0) return toUnlock

  const now = new Date()
  const values = toUnlock.map(badgeId => ({ id: nanoid(), userId, badgeId, unlockedAt: now }))
  await db.insert(achievements).values(values).onConflictDoNothing({
    target: [achievements.userId, achievements.badgeId],
  })

  return toUnlock
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export const achievementsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const unlocked = await ctx.db.select().from(achievements)
      .where(eq(achievements.userId, ctx.user.id))

    return BADGES.map(badge => ({
      ...badge,
      unlocked: unlocked.some(u => u.badgeId === badge.id),
      unlockedAt: unlocked.find(u => u.badgeId === badge.id)?.unlockedAt ?? null,
    }))
  }),

  check: protectedProcedure.mutation(async ({ ctx }) => {
    const rl = checkRateLimit(POLICIES.ACHIEVEMENT_CHECK, `achievement:check:${ctx.user.id}`)
    if (!rl.allowed) {
      auditLog("rate_limit_hit", { action: "achievement_check", userId: ctx.user.id })
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
    }

    const toUnlock = await checkAndUnlockAchievements(ctx.db, ctx.user.id)
    return toUnlock.map((id: string) => BADGES.find(b => b.id === id)!).filter(Boolean)
  }),
})
