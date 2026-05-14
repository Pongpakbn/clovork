import { z } from "zod"

export const updateSettingsSchema = z.object({
  workDuration: z.number().min(1).max(120).optional(),
  shortBreakDuration: z.number().min(1).max(60).optional(),
  longBreakDuration: z.number().min(1).max(60).optional(),
  sessionsBeforeLongBreak: z.number().min(1).max(10).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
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
  customBackgroundUrl: z.string().nullable().optional(),
})
