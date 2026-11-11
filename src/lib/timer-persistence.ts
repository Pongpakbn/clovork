import { z } from "zod"
import { KEYS } from "@/lib/store/storage"

export type TimerMode = "work" | "short_break" | "long_break"

const timerModeSchema = z.enum(["work", "short_break", "long_break"])

const persistedTimerStateSchema = z.object({
  mode: timerModeSchema,
  isRunning: z.boolean(),
  startTime: z.number(),
  baseTimeRemaining: z.number(),
  // A stopped snapshot at the mode's full length (reset/skip/mode switch),
  // written so other tabs stop their copy of the run. Readers take the
  // duration from current settings instead of baseTimeRemaining, so a later
  // duration change isn't undone by this snapshot on reload.
  fresh: z.boolean().optional(),
})

export type PersistedTimerState = z.infer<typeof persistedTimerStateSchema>

// Key names live in the store's registry (storage.ts KEYS).

// The completed-sessions counter is per-day: yesterday's sessions don't count
// toward today's long-break cadence — the cycle restarts every morning. The
// day stamp lives next to the counter; a load that crosses midnight resets.
function localDay(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

// Resets the per-day counters (completed and skipped work sessions) when the
// stored day stamp isn't today. Returns true when it reset.
function rolloverIfNewDay(): boolean {
  const today = localDay()
  if (localStorage.getItem(KEYS.lastActiveDay) === today) return false
  localStorage.setItem(KEYS.lastActiveDay, today)
  localStorage.setItem(KEYS.completedSessions, "0")
  localStorage.setItem(KEYS.skippedSessions, "0")
  return true
}

function readCount(key: string): number {
  const stored = localStorage.getItem(key)
  if (!stored) return 0
  const n = parseInt(stored, 10)
  return Number.isFinite(n) ? Math.max(0, n) : 0
}

export function loadCompletedSessions(): number {
  if (typeof window === "undefined") return 0
  try {
    if (rolloverIfNewDay()) return 0
    return readCount(KEYS.completedSessions)
  } catch {
    return 0
  }
}

/**
 * Live day-rollover for a tab left open across midnight. loadCompletedSessions
 * only resets at load time, so without this the stale count would be stamped
 * onto the new day's key on the next save — and getNextMode could award a long
 * break off sessions that predate today. Cheap; call at every point that reads
 * or writes the counter. Returns the count current for today.
 */
export function maybeRolloverCompletedSessions(count: number): number {
  if (typeof window === "undefined") return count
  try {
    return rolloverIfNewDay() ? 0 : count
  } catch {
    return count
  }
}

// Work sessions skipped today. They don't count as completed (the daily
// count stays honest) but they do move the long-break cadence: skipping the
// 4th focus session lands on the long break just like finishing it would.
// Read from storage at every decision so all tabs agree.
export function loadSkippedSessions(): number {
  if (typeof window === "undefined") return 0
  try {
    if (rolloverIfNewDay()) return 0
    return readCount(KEYS.skippedSessions)
  } catch {
    return 0
  }
}

export function saveSkippedSessions(count: number) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(KEYS.skippedSessions, String(count))
    localStorage.setItem(KEYS.lastActiveDay, localDay())
  } catch {}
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

/** Validate a raw persisted-state string without touching storage. */
export function parseTimerState(raw: string | null): PersistedTimerState | null {
  if (!raw) return null
  try {
    const result = persistedTimerStateSchema.safeParse(JSON.parse(raw))
    return result.success ? result.data : null
  } catch {
    return null
  }
}

export function loadTimerState(): PersistedTimerState | null {
  if (typeof window === "undefined") return null
  try {
    const state = parseTimerState(localStorage.getItem(KEYS.timerState))
    if (!state) {
      // Unparseable JSON is just as corrupt as a schema violation
      clearTimerState()
    }
    return state
  } catch {
    clearTimerState()
    return null
  }
}

/**
 * With two tabs open, both adopt the same running session (cross-tab sync)
 * and both reach zero — without a gate the alarm and notification fire once
 * per tab. The first tab to finish claims the run (identified by mode +
 * start time, which adopted tabs share); later tabs get false and stay quiet.
 * navigator.locks serialises the check-and-set across tabs so near-simultaneous
 * finishes can't both win; without it the localStorage claim still covers the
 * common case. A run with no start time can't be identified, so it always wins.
 */
export async function claimCompletion(mode: TimerMode, startTime: number): Promise<boolean> {
  if (typeof window === "undefined" || !startTime) return true
  const runId = `${mode}:${startTime}`
  const tryClaim = (): boolean => {
    try {
      if (localStorage.getItem(KEYS.completionClaim) === runId) return false
      localStorage.setItem(KEYS.completionClaim, runId)
    } catch {
      // Storage unavailable — can't coordinate, so don't suppress the alarm
    }
    return true
  }
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined
  if (!locks) return tryClaim()
  try {
    return await locks.request("clovork-completion", async () => tryClaim())
  } catch {
    return tryClaim()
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
