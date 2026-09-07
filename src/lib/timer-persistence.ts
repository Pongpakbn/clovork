import { z } from "zod"
import { KEYS } from "@/lib/store/storage"

export type TimerMode = "work" | "short_break" | "long_break"

const timerModeSchema = z.enum(["work", "short_break", "long_break"])

const persistedTimerStateSchema = z.object({
  mode: timerModeSchema,
  isRunning: z.boolean(),
  startTime: z.number(),
  baseTimeRemaining: z.number(),
})

export type PersistedTimerState = z.infer<typeof persistedTimerStateSchema>

// Key names live in the store's registry (storage.ts KEYS).

// The completed-sessions counter is per-day: yesterday's sessions don't count
// toward today's long-break cadence — the cycle restarts every morning. The
// day stamp lives next to the counter; a load that crosses midnight resets.
function localDay(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function loadCompletedSessions(): number {
  if (typeof window === "undefined") return 0
  try {
    const today = localDay()
    if (localStorage.getItem(KEYS.lastActiveDay) !== today) {
      localStorage.setItem(KEYS.lastActiveDay, today)
      localStorage.setItem(KEYS.completedSessions, "0")
      return 0
    }
    const stored = localStorage.getItem(KEYS.completedSessions)
    if (!stored) return 0
    const n = parseInt(stored, 10)
    return Number.isFinite(n) ? Math.max(0, n) : 0
  } catch {
    return 0
  }
}

export function saveCompletedSessions(count: number) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(KEYS.completedSessions, String(count))
    localStorage.setItem(KEYS.lastActiveDay, localDay())
  } catch {}
}

export function saveTimerState(state: PersistedTimerState) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(KEYS.timerState, JSON.stringify(state))
  } catch {}
}

export function clearTimerState() {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(KEYS.timerState)
  } catch {}
}

export function loadTimerState(): PersistedTimerState | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(KEYS.timerState)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const result = persistedTimerStateSchema.safeParse(parsed)
    if (!result.success) {
      clearTimerState()
      return null
    }
    return result.data
  } catch {
    // Unparseable JSON is just as corrupt as a schema violation
    clearTimerState()
    return null
  }
}

export function computeRecoveredTime(s: PersistedTimerState): number {
  if (!s.isRunning) return s.baseTimeRemaining
  const elapsed = Math.floor((Date.now() - s.startTime) / 1000)
  return Math.max(0, s.baseTimeRemaining - elapsed)
}

export function getNextMode(
  currentMode: TimerMode,
  completedSessions: number,
  sessionsBeforeLongBreak: number
): TimerMode {
  if (currentMode === "work") {
    // A non-positive threshold would make the modulo NaN and disable long
    // breaks entirely — fall back to a safe cadence instead.
    const threshold = Math.max(1, sessionsBeforeLongBreak)
    // Zero completed sessions earns no long break — the modulo alone would
    // send a first-time skip straight to long_break.
    return completedSessions > 0 && completedSessions % threshold === 0
      ? "long_break"
      : "short_break"
  }
  return "work"
}
