import { z } from "zod"

export const updateSettingsSchema = z.object({
  workDuration: z.number().min(5).max(120).optional(),
  shortBreakDuration: z.number().min(1).max(60).optional(),
  longBreakDuration: z.number().min(5).max(60).optional(),
  sessionsBeforeLongBreak: z.number().min(1).max(10).optional(),
  timerTheme: z.enum(["default", "midnight", "sakura", "forest", "ocean", "sunset", "seasonal"]).optional(),
  lofiEnabled: z.boolean().optional(),
  lofiVolume: z.number().min(0).max(100).optional(),
  rainEnabled: z.boolean().optional(),
  rainVolume: z.number().min(0).max(100).optional(),
  cafeEnabled: z.boolean().optional(),
  cafeVolume: z.number().min(0).max(100).optional(),
  fireEnabled: z.boolean().optional(),
  fireVolume: z.number().min(0).max(100).optional(),
  dailyPomodoroGoal: z.number().min(1).max(20).optional(),
  weeklyPomodoroGoal: z.number().min(1).max(200).optional(),
  alarmSound: z.enum(["chime", "bell", "ding", "gong", "whistle"]).optional(),
  backgroundId: z.string().optional(),
  customBackgroundUrl: z.string().refine(
    (val) => val.startsWith("data:") || val.startsWith("/") || val.startsWith("http://") || val.startsWith("https://"),
    "Must be a valid URL, path, or data URL"
  ).nullable().optional(),
  autoStartTimer: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
  notifyWorkComplete: z.boolean().optional(),
  notifyBreakComplete: z.boolean().optional(),
  notifyIdleReminder: z.boolean().optional(),
  clockFormat: z.enum(["12h", "24h"]).optional(),
  sessionNoteFrequency: z.enum(["off", "occasionally", "always"]).optional(),
  mascot: z.enum(["party_blob", "cat_tap", "mario_yoshi", "duck", "custom"]).optional(),
  customMascotUrl: z.string().refine(
    (val) => val.startsWith("data:") || val.startsWith("/") || val.startsWith("http://") || val.startsWith("https://"),
    "Must be a valid URL, path, or data URL"
  ).nullable().optional(),
  autoBreathingAfterBreak: z.boolean().optional(),
})
