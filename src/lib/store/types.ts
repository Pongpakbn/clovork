import { z } from "zod"
import { DEFAULT_SETTINGS } from "@/lib/defaults"

// ---------------------------------------------------------------------------
// Entity schemas + types (mirror of the legacy Postgres schema, minus userId —
// the app is now single-user/local-only). Timestamps are ISO strings, matching
// what tRPC already serialised over the wire (no superjson).
// ---------------------------------------------------------------------------

export const columnSchema = z.object({
  id: z.string(),
  title: z.string(),
  position: z.number(),
  color: z.string().nullable(),
})
export type Column = z.infer<typeof columnSchema>

export const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  columnId: z.string(),
  position: z.number(),
  pomodorosEstimate: z.number(),
  pomodorosCompleted: z.number(),
  dueDate: z.string().nullable(),
  recurrence: z.enum(["none", "daily", "weekly"]),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Task = z.infer<typeof taskSchema>
export type Recurrence = Task["recurrence"]

export const sessionSchema = z.object({
  id: z.string(),
  taskId: z.string().nullable(),
  type: z.enum(["work", "short_break", "long_break"]),
  durationMinutes: z.number(),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
  completed: z.boolean(),
  note: z.string().nullable(),
  mood: z.string().nullable(),
  tagId: z.string().nullable(),
})
export type Session = z.infer<typeof sessionSchema>
export type SessionType = Session["type"]

export const tagSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
})
export type Tag = z.infer<typeof tagSchema>

export const taskTagSchema = z.object({
  taskId: z.string(),
  tagId: z.string(),
})
export type TaskTag = z.infer<typeof taskTagSchema>

export const dailyStatSchema = z.object({
  date: z.string(), // YYYY-MM-DD
  totalPomodoros: z.number(),
  totalWorkMinutes: z.number(),
})
export type DailyStat = z.infer<typeof dailyStatSchema>

export const achievementSchema = z.object({
  badgeId: z.string(),
  unlockedAt: z.string(),
})
export type Achievement = z.infer<typeof achievementSchema>

// Settings: explicitly-typed (widened) shape. We don't derive from
// `typeof DEFAULT_SETTINGS` because that `as const` object would narrow every
// field to a single literal and break comparisons in consumers.
import type { AlarmType } from "@/lib/audio"
import type { MascotType } from "@/lib/mascots"
import type { TimerThemeType } from "@/lib/themes"

export interface Settings {
  workDuration: number
  shortBreakDuration: number
  longBreakDuration: number
  sessionsBeforeLongBreak: number
  theme: "light" | "dark" | "system"
  timerTheme: TimerThemeType
  lofiEnabled: boolean
  lofiVolume: number
  rainEnabled: boolean
  rainVolume: number
  cafeEnabled: boolean
  cafeVolume: number
  fireEnabled: boolean
  fireVolume: number
  dailyPomodoroGoal: number
  weeklyPomodoroGoal: number
  alarmSound: AlarmType
  backgroundId: string
  customBackgroundUrl: string
  autoStartTimer: boolean
  notificationsEnabled: boolean
  notifyWorkComplete: boolean
  notifyBreakComplete: boolean
  notifyIdleReminder: boolean
  clockFormat: "12h" | "24h"
  sessionNoteFrequency: "off" | "occasionally" | "always"
  mascot: MascotType
  customMascotUrl: string
  autoBreathingAfterBreak: boolean
}

export function defaultSettings(): Settings {
  return {
    ...DEFAULT_SETTINGS,
    customBackgroundUrl: "",
    customMascotUrl: "",
  }
}

export const settingsPartialSchema = z.record(z.string(), z.unknown())
