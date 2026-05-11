import { nanoid } from "nanoid"
import { eq, and, gte, sql } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { achievements, dailyStats, sessions, templates, plants } from "@/server/db/schema"

export const BADGES = [
  { id: "first_pomodoro",    name: "First Step",       description: "Complete your first pomodoro",        icon: "🌱" },
  { id: "streak_3",          name: "Getting Warmed Up", description: "Maintain a 3-day streak",           icon: "🔥" },
  { id: "streak_7",          name: "Week Warrior",       description: "Maintain a 7-day streak",           icon: "⭐" },
  { id: "streak_30",         name: "Monthly Master",     description: "Maintain a 30-day streak",          icon: "🏆" },
  { id: "hundred_pomodoros", name: "Century",            description: "Complete 100 pomodoros",            icon: "💯" },
  { id: "early_bird",        name: "Early Bird",         description: "Complete a pomodoro before 9am",    icon: "🌅" },
  { id: "night_owl",         name: "Night Owl",          description: "Complete a pomodoro after 10pm",    icon: "🦉" },
  { id: "template_master",   name: "Template Master",    description: "Create 5 templates",               icon: "📋" },
  { id: "garden_grower",     name: "Garden Grower",       description: "Plant 10 plants",                 icon: "🌿" },
  { id: "garden_bloom",      name: "Green Thumb",         description: "Have 3 plants reach stage 4",      icon: "🌸" },
  { id: "fifty_pomodoros",  name: "Half Century",        description: "Complete 50 pomodoros",             icon: "🌻" },
  { id: "ten_pomodoros_day", name: "Power Day",           description: "Complete 10 pomodoros in one day",  icon: "⚡" },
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
  const today = new Date().toISOString().split("T")[0]

  // Run aggregation queries in parallel
  const [
    unlockedRows,
    todayStats,
    recentStats,
    totalWorkCount,
    templateCount,
    plantCount,
    bloomCount,
    hasEarlyBird,
    hasNightOwl,
  ] = await Promise.all([
    // Already unlocked badges
    db.select({ badgeId: achievements.badgeId }).from(achievements)
      .where(eq(achievements.userId, userId)),

    // Today's stats
    db.select().from(dailyStats)
      .where(and(eq(dailyStats.userId, userId), eq(dailyStats.date, today)))
      .get(),

    // Last 60 days stats (for streak)
    db.select({ date: dailyStats.date, totalPomodoros: dailyStats.totalPomodoros })
      .from(dailyStats)
      .where(and(eq(dailyStats.userId, userId), gte(dailyStats.date, sixtyDaysAgoStr))),

    // Total completed work sessions count
    db.select({ count: sql<number>`count(*)` }).from(sessions)
      .where(and(eq(sessions.userId, userId), eq(sessions.type, "work"), eq(sessions.completed, true)))
      .get(),

    // Template count
    db.select({ count: sql<number>`count(*)` }).from(templates)
      .where(eq(templates.userId, userId))
      .get(),

    // Plant count
    db.select({ count: sql<number>`count(*)` }).from(plants)
      .where(eq(plants.userId, userId))
      .get(),

    // Bloom count (stage >= 4)
    db.select({ count: sql<number>`count(*)` }).from(plants)
      .where(and(eq(plants.userId, userId), gte(plants.stage, 4)))
      .get(),

    // Has early bird session (completed work before 9am)
    db.select({ count: sql<number>`count(*)` }).from(sessions)
      .where(and(
        eq(sessions.userId, userId),
        eq(sessions.type, "work"),
        eq(sessions.completed, true),
        sql`CAST(strftime('%H', completed_at / 1000, 'unixepoch') AS INTEGER) < 9`,
      ))
      .get(),

    // Has night owl session (completed work after 10pm)
    db.select({ count: sql<number>`count(*)` }).from(sessions)
      .where(and(
        eq(sessions.userId, userId),
        eq(sessions.type, "work"),
        eq(sessions.completed, true),
        sql`CAST(strftime('%H', completed_at / 1000, 'unixepoch') AS INTEGER) >= 22`,
      ))
      .get(),
  ])

  const unlocked = new Set(unlockedRows.map(r => r.badgeId))
  const totalAllTimePomodoros = totalWorkCount?.count ?? 0
  const sessionDates = new Set(recentStats.filter(s => s.totalPomodoros > 0).map(s => s.date))
  const { computeStreak } = await import("@/server/lib/streak")
  const { streak } = computeStreak(sessionDates)

  const toUnlock: string[] = []
  if (!unlocked.has("first_pomodoro")     && totalAllTimePomodoros >= 1)    toUnlock.push("first_pomodoro")
  if (!unlocked.has("streak_3")           && streak >= 3)                   toUnlock.push("streak_3")
  if (!unlocked.has("streak_7")           && streak >= 7)                   toUnlock.push("streak_7")
  if (!unlocked.has("streak_30")          && streak >= 30)                  toUnlock.push("streak_30")
  if (!unlocked.has("hundred_pomodoros")  && totalAllTimePomodoros >= 100)  toUnlock.push("hundred_pomodoros")
  if (!unlocked.has("fifty_pomodoros")    && totalAllTimePomodoros >= 50)   toUnlock.push("fifty_pomodoros")
  if (!unlocked.has("ten_pomodoros_day")  && (todayStats?.totalPomodoros ?? 0) >= 10) toUnlock.push("ten_pomodoros_day")
  if (!unlocked.has("template_master")    && (templateCount?.count ?? 0) >= 5)   toUnlock.push("template_master")
  if (!unlocked.has("garden_grower")      && (plantCount?.count ?? 0) >= 10)      toUnlock.push("garden_grower")
  if (!unlocked.has("garden_bloom")       && (bloomCount?.count ?? 0) >= 3)       toUnlock.push("garden_bloom")
  if (!unlocked.has("early_bird")         && (hasEarlyBird?.count ?? 0) > 0)      toUnlock.push("early_bird")
  if (!unlocked.has("night_owl")          && (hasNightOwl?.count ?? 0) > 0)       toUnlock.push("night_owl")

  if (toUnlock.length === 0) return toUnlock

  const now = new Date()
  const values = toUnlock.map(badgeId => ({ id: nanoid(), userId, badgeId, unlockedAt: now }))
  await db.insert(achievements).values(values)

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
    const toUnlock = await checkAndUnlockAchievements(ctx.db, ctx.user.id)
    return toUnlock.map((id: string) => BADGES.find(b => b.id === id)!).filter(Boolean)
  }),
})
