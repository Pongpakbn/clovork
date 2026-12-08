// Single source of truth for default settings. The field-level zod catches in
// `store/types.ts` read from here, so any corrupt stored value falls back to
// these instead of flowing into the timer.
//
// Deliberately NOT annotated as `Settings` — the schema's `.catch()`s infer
// from these values, so annotating with the schema-derived type would create
// a circular type reference.
export const DEFAULT_SETTINGS = {
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  sessionsBeforeLongBreak: 4,
  timerTheme: "default" as const,
  lofiEnabled: false,
  lofiVolume: 50,
  youtubeEnabled: false,
  youtubeVolume: 50,
  youtubeUrl: "",
  youtubeQueue: [] as string[],
  // Now-playing card drag offsets from its fixed home (top-left, px).
  nowPlayingX: 0,
  nowPlayingY: 0,
  rainEnabled: false,
  rainVolume: 50,
  cafeEnabled: false,
  cafeVolume: 50,
  fireEnabled: false,
  fireVolume: 50,
  masterVolume: 100,
  // Independent of masterVolume (which drives the ambient mixer): quieting
  // ambience must never quiet the end-of-session alarm with it.
  alarmVolume: 100,
  alarmSound: "chime" as const,
  backgroundId: "cozy-room",
  customBackgroundUrl: "",
  customMascotUrl: "",
  autoStartTimer: false,
  // Opt-in: notifications fire only after the user explicitly enables them
  // (onboarding "Enable" or the Timer settings toggle) — never by default.
  notificationsEnabled: false,
  notifyWorkComplete: true,
  notifyBreakComplete: true,
  notifyIdleReminder: true,
  mascot: "mario_yoshi" as const,
  autoBreathingAfterBreak: false,
  // Look of the YouTube now-playing card, and whether it shows synced lyrics.
  playerSkin: "spotify" as const,
  playerLyrics: false,
  // Top bar shows just the line being sung, floating on the page without the notch.
  playerLyricsOnly: false,
  // Width of the open Cover card in px (drag its bottom-right corner); the height follows the video shape (landscape).
  playerWidth: 640,
  // The Cover card folded down to one compact row (the video is hidden while folded).
  playerCollapsed: false,
  // Timer drag offsets from its centred home (px), and how visible it is (percent) — lets a
  // busy video background show through instead of fighting the digits.
  timerX: 0,
  timerY: 0,
  timerOpacity: 100,
  // Size of the timer digits and progress (percent of the screen-fitted default).
  timerScale: 100,
}
