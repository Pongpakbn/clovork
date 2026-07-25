import { z } from "zod"
import { loadJSON, saveJSON, KEYS } from "./storage"
import { achievementSchema, type Achievement } from "./types"
import { computeStreak } from "@/lib/streak"
// Imported lazily-resolved at call time; the collections ↔ achievements cycle is
// safe because both modules only invoke each other inside function bodies.
import { listSessions, listDailyStats } from "./collections"

export const BADGES = [
  { id: "first_pomodoro", name: "First Step", description: "Complete your first pomodoro", icon: "🌱" },
  { id: "streak_3", name: "Getting Warmed Up", description: "Maintain a 3-day streak", icon: "🔥" },
  { id: "streak_7", name: "Week Warrior", description: "Maintain a 7-day streak", icon: "⭐" },
  { id: "streak_30", name: "Monthly Master", description: "Maintain a 30-day streak", icon: "🏆" },
  { id: "hundred_pomodoros", name: "Century", description: "Complete 100 pomodoros", icon: "💯" },
  { id: "early_bird", name: "Early Bird", description: "Complete a session before 7 AM", icon: "🐦" },
  { id: "night_owl", name: "Night Owl", description: "Complete a session after 11 PM", icon: "🦉" },
] as const
export type Badge = (typeof BADGES)[number]

export function listUnlocked(): Achievement[] {
  return loadJSON<Achievement[]>(KEYS.achievements, z.array(achievementSchema), [])
}

export function listAchievements(): (Badge & { unlocked: boolean; unlockedAt: string | null })[] {
  const unlocked = listUnlocked()
  const at = new Map(unlocked.map((u) => [u.badgeId, u.unlockedAt]))
  return BADGES.map((b) => ({ ...b, unlocked: at.has(b.id), unlockedAt: at.get(b.id) ?? null }))
}

/**
 * Evaluate every badge against the current local data, persist any newly-earned
 * ones, and return the list of badge ids unlocked by this call. Mirrors the
 * legacy server `checkAndUnlockAchievements`, with hours derived from the
 * browser's local clock (instead of the DB timezone).
 */
export function checkAndUnlockAchievements(): string[] {
  const unlocked = new Set(listUnlocked().map((u) => u.badgeId))

  const sessions = listSessions()
  const completedWork = sessions.filter((s) => s.completed && s.type === "work")
  const totalWork = completedWork.length

  const sessionDates = new Set(
    listDailyStats().filter((s) => s.totalPomodoros > 0).map((s) => s.date)
  )
  const { streak } = computeStreak(sessionDates)

  const hours = completedWork
    .filter((s) => s.completedAt)
    .map((s) => new Date(s.completedAt!).getHours())
  const earlyBird = hours.some((h) => h < 7)
  const nightOwl = hours.some((h) => h >= 23)

  const toUnlock: string[] = []
  if (!unlocked.has("first_pomodoro") && totalWork >= 1) toUnlock.push("first_pomodoro")
  if (!unlocked.has("streak_3") && streak >= 3) toUnlock.push("streak_3")
  if (!unlocked.has("streak_7") && streak >= 7) toUnlock.push("streak_7")
  if (!unlocked.has("streak_30") && streak >= 30) toUnlock.push("streak_30")
  if (!unlocked.has("hundred_pomodoros") && totalWork >= 100) toUnlock.push("hundred_pomodoros")
  if (!unlocked.has("early_bird") && earlyBird) toUnlock.push("early_bird")
  if (!unlocked.has("night_owl") && nightOwl) toUnlock.push("night_owl")

  if (toUnlock.length === 0) return []

  const now = new Date().toISOString()
  const all = listUnlocked()
  for (const badgeId of toUnlock) all.push({ badgeId, unlockedAt: now })
  saveJSON(KEYS.achievements, all)
  return toUnlock
}
