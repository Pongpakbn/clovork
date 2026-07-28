import { z } from "zod"

export type TimerMode = "work" | "short_break" | "long_break"

const timerModeSchema = z.enum(["work", "short_break", "long_break"])

const persistedTimerStateSchema = z.object({
  mode: timerModeSchema,
  isRunning: z.boolean(),
  startTime: z.number(),
  baseTimeRemaining: z.number(),
})

export type PersistedTimerState = z.infer<typeof persistedTimerStateSchema>

// Separate counter for the long-break cadence — kept independent of the timer
// state blob so it survives across completed work intervals.
const COMPLETED_SESSIONS_KEY = "clovork_completed_sessions"
const TIMER_STATE_KEY = "clovork_timer_state"

export function loadCompletedSessions(): number {
  if (typeof window === "undefined") return 0
  try {
    const stored = localStorage.getItem(COMPLETED_SESSIONS_KEY)
    if (!stored) return 0
    const n = parseInt(stored, 10)
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

export function saveCompletedSessions(count: number) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(COMPLETED_SESSIONS_KEY, String(count))
  } catch {}
}

export function saveTimerState(state: PersistedTimerState) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(TIMER_STATE_KEY, JSON.stringify(state))
  } catch {}
}

export function clearTimerState() {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(TIMER_STATE_KEY)
  } catch {}
}

export function loadTimerState(): PersistedTimerState | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(TIMER_STATE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const result = persistedTimerStateSchema.safeParse(parsed)
    if (!result.success) {
      clearTimerState()
      return null
    }
    return result.data
  } catch {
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
    return completedSessions % sessionsBeforeLongBreak === 0
      ? "long_break"
      : "short_break"
  }
  return "work"
}
