import { nanoid } from "nanoid"
import { eq, and, gte } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { achievements, dailyStats, sessions, templates, plants } from "@/server/db/schema"
import { db } from "@/server/db"

type DbInstance = typeof db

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
// ---------------------------------------------------------------------------

export async function checkAndUnlockAchievements(db: DbInstance, userId: string) {
  const sixtyDaysAgo = new Date()
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 59)
  sixtyDaysAgo.setHours(0, 0, 0, 0)

  const [unlockedRows, recentStats, allSessions, templateRows, plantRows] = await Promise.all([
    db.select({ badgeId: achievements.badgeId }).from(achievements)
      .where(eq(achievements.userId, userId)),
    db.select().from(dailyStats)
      .where(and(eq(dailyStats.userId, userId), gte(dailyStats.date, sixtyDaysAgo.toISOString().split("T")[0]))),
    db.select().from(sessions)
      .where(and(eq(sessions.userId, userId), eq(sessions.completed, true))),
    db.select().from(templates).where(eq(templates.userId, userId)),
    db.select().from(plants).where(eq(plants.userId, userId)),
  ])

  const unlocked = new Set(unlockedRows.map((r: any) => r.badgeId))
  const today = new Date().toISOString().split("T")[0]
  const todayStat = recentStats.find((s: any) => s.date === today)
  const totalAllTimePomodoros = allSessions.filter((s: any) => s.type === "work" && s.completed).length

  const sessionDates = new Set(recentStats.filter((s: any) => s.totalPomodoros > 0).map((s: any) => s.date))
  let streak = 0
  const cur = new Date()
  if (sessionDates.has(today)) { streak = 1; cur.setDate(cur.getDate() - 1) }
  else { cur.setDate(cur.getDate() - 1) }
  for (let i = 0; i < 60; i++) {
    const d = cur.toISOString().split("T")[0]
    if (sessionDates.has(d)) { streak++; cur.setDate(cur.getDate() - 1) }
    else break
  }

  const toUnlock: string[] = []
  if (!unlocked.has("first_pomodoro")     && totalAllTimePomodoros >= 1)  toUnlock.push("first_pomodoro")
  if (!unlocked.has("streak_3")           && streak >= 3)                 toUnlock.push("streak_3")
  if (!unlocked.has("streak_7")           && streak >= 7)                 toUnlock.push("streak_7")
  if (!unlocked.has("streak_30")          && streak >= 30)                toUnlock.push("streak_30")
  if (!unlocked.has("hundred_pomodoros")  && totalAllTimePomodoros >= 100) toUnlock.push("hundred_pomodoros")
  if (!unlocked.has("fifty_pomodoros")     && totalAllTimePomodoros >= 50)  toUnlock.push("fifty_pomodoros")
  if (!unlocked.has("ten_pomodoros_day")   && (todayStat?.totalPomodoros ?? 0) >= 10) toUnlock.push("ten_pomodoros_day")
  if (!unlocked.has("template_master")     && templateRows.length >= 5)    toUnlock.push("template_master")
  if (!unlocked.has("garden_grower")       && plantRows.length >= 10)       toUnlock.push("garden_grower")
  if (!unlocked.has("garden_bloom")        && plantRows.filter((p: any) => p.stage >= 4).length >= 3) toUnlock.push("garden_bloom")

  // Early bird: completed a work session before 9am
  if (!unlocked.has("early_bird")) {
    const morningSession = allSessions.find((s: any) => {
      if (s.type !== "work" || !s.completedAt) return false
      const hour = new Date(s.completedAt).getHours()
      return hour < 9
    })
    if (morningSession) toUnlock.push("early_bird")
  }

  // Night owl: completed a work session after 10pm
  if (!unlocked.has("night_owl")) {
    const nightSession = allSessions.find((s: any) => {
      if (s.type !== "work" || !s.completedAt) return false
      const hour = new Date(s.completedAt).getHours()
      return hour >= 22
    })
    if (nightSession) toUnlock.push("night_owl")
  }

  if (toUnlock.length === 0) return toUnlock

  const now = new Date()
  for (const badgeId of toUnlock) {
    await db.insert(achievements).values({ id: nanoid(), userId, badgeId, unlockedAt: now })
  }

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
