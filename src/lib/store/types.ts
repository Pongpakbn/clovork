// Settings shape for the pure timer, validated at the storage boundary.
// Every field carries a `.catch()` fallback so one corrupt value can't poison
// the whole blob (or reach the timer as NaN) — it degrades to that field's
// default instead.
import { z } from "zod"
import { ALARM_SOUNDS, type AlarmType } from "@/lib/audio/alarm"
import { MASCOT_OPTIONS, type MascotType } from "@/lib/mascots"
import { TIMER_THEMES, type TimerThemeType } from "@/lib/themes"
import { DEFAULT_SETTINGS } from "@/lib/defaults"

const TIMER_THEME_IDS = Object.keys(TIMER_THEMES) as [TimerThemeType, ...TimerThemeType[]]
const MASCOT_IDS = MASCOT_OPTIONS.map((m) => m.id) as [MascotType, ...MascotType[]]
const ALARM_IDS = ALARM_SOUNDS.map((a) => a.id) as [AlarmType, ...AlarmType[]]

export const PLAYER_SKINS = ["spotify", "island", "dock"] as const
export type PlayerSkin = (typeof PLAYER_SKINS)[number]

const volume = (fallback: number) => z.number().min(0).max(100).catch(fallback)

export const settingsSchema = z.object({
  workDuration: z.number().int().min(1).max(180).catch(DEFAULT_SETTINGS.workDuration),
  shortBreakDuration: z.number().int().min(1).max(60).catch(DEFAULT_SETTINGS.shortBreakDuration),
  longBreakDuration: z.number().int().min(1).max(90).catch(DEFAULT_SETTINGS.longBreakDuration),
  sessionsBeforeLongBreak: z.number().int().min(1).max(12).catch(DEFAULT_SETTINGS.sessionsBeforeLongBreak),
  timerTheme: z.enum(TIMER_THEME_IDS).catch(DEFAULT_SETTINGS.timerTheme),
  lofiEnabled: z.boolean().catch(DEFAULT_SETTINGS.lofiEnabled),
  lofiVolume: volume(DEFAULT_SETTINGS.lofiVolume),
  youtubeEnabled: z.boolean().catch(DEFAULT_SETTINGS.youtubeEnabled),
  youtubeVolume: volume(DEFAULT_SETTINGS.youtubeVolume),
  youtubeUrl: z.string().max(500).catch(""),
  // Extra links the now-playing card's "next" button walks (cyclically) —
  // each entry is validated where it's used (parseYouTubeUrl), and the cap
  // keeps a corrupt storage blob from bloating the settings.
  youtubeQueue: z.array(z.string().max(500)).max(50).catch([]),
  // Now-playing card drag offsets from its fixed home (top-left, px) —
  // clamped back into the viewport wherever they're applied, so the catch
  // only has to keep the type sane.
  nowPlayingX: z.number().catch(0),
  nowPlayingY: z.number().catch(0),
  rainEnabled: z.boolean().catch(DEFAULT_SETTINGS.rainEnabled),
  rainVolume: volume(DEFAULT_SETTINGS.rainVolume),
  cafeEnabled: z.boolean().catch(DEFAULT_SETTINGS.cafeEnabled),
  cafeVolume: volume(DEFAULT_SETTINGS.cafeVolume),
  fireEnabled: z.boolean().catch(DEFAULT_SETTINGS.fireEnabled),
  fireVolume: volume(DEFAULT_SETTINGS.fireVolume),
  masterVolume: volume(DEFAULT_SETTINGS.masterVolume),
  alarmVolume: volume(DEFAULT_SETTINGS.alarmVolume),
  alarmSound: z.enum(ALARM_IDS).catch(DEFAULT_SETTINGS.alarmSound),
  backgroundId: z.string().catch(DEFAULT_SETTINGS.backgroundId),
  customBackgroundUrl: z.string().catch(""),
  customMascotUrl: z.string().catch(""),
  autoStartTimer: z.boolean().catch(DEFAULT_SETTINGS.autoStartTimer),
  notificationsEnabled: z.boolean().catch(DEFAULT_SETTINGS.notificationsEnabled),
  notifyWorkComplete: z.boolean().catch(DEFAULT_SETTINGS.notifyWorkComplete),
  notifyBreakComplete: z.boolean().catch(DEFAULT_SETTINGS.notifyBreakComplete),
  notifyIdleReminder: z.boolean().catch(DEFAULT_SETTINGS.notifyIdleReminder),
  mascot: z.enum(MASCOT_IDS).catch(DEFAULT_SETTINGS.mascot),
  autoBreathingAfterBreak: z.boolean().catch(DEFAULT_SETTINGS.autoBreathingAfterBreak),
  playerSkin: z.enum(PLAYER_SKINS).catch(DEFAULT_SETTINGS.playerSkin),
  playerLyrics: z.boolean().catch(DEFAULT_SETTINGS.playerLyrics),
  playerLyricsOnly: z.boolean().catch(DEFAULT_SETTINGS.playerLyricsOnly),
  playerWidth: z.number().min(416).max(960).catch(DEFAULT_SETTINGS.playerWidth),
  playerCollapsed: z.boolean().catch(DEFAULT_SETTINGS.playerCollapsed),
  timerX: z.number().catch(0),
  timerY: z.number().catch(0),
  timerOpacity: z.number().min(15).max(100).catch(DEFAULT_SETTINGS.timerOpacity),
  timerScale: z.number().min(50).max(150).catch(DEFAULT_SETTINGS.timerScale),
})

export type Settings = z.infer<typeof settingsSchema>
