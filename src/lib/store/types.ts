// Settings shape for the pure timer. Widened explicitly (not derived from
// `typeof DEFAULT_SETTINGS`) so the `as const` defaults don't narrow every
// field to a single literal and break comparisons in consumers.
import type { AlarmType } from "@/lib/audio"
import type { MascotType } from "@/lib/mascots"
import type { TimerThemeType } from "@/lib/themes"
import { DEFAULT_SETTINGS } from "@/lib/defaults"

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
  masterVolume: number
  alarmSound: AlarmType
  backgroundId: string
  customBackgroundUrl: string
  autoStartTimer: boolean
  notificationsEnabled: boolean
  notifyWorkComplete: boolean
  notifyBreakComplete: boolean
  notifyIdleReminder: boolean
  clockFormat: "12h" | "24h"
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
