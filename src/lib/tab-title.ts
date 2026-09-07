import { splitClock } from "@/lib/utils"

export const BASE_TITLE = "Clovork"

const MODE_LABELS: Record<"work" | "short_break" | "long_break", string> = {
  work: "Focus",
  short_break: "Short Break",
  long_break: "Long Break",
}

/**
 * The tab-title text for the current timer state. Pure (no DOM) so the
 * formatting is unit-testable; `useTabTitle` applies it.
 *
 * The core pomodoro use case is working in ANOTHER tab — the title is the
 * only surface the timer owns out there, so it mirrors the on-screen clock
 * (same `splitClock`) plus the mode, marks a paused session with ⏸, and
 * falls back to the plain app title when the timer is idle at full length.
 */
export function tabTitleFor(
  timeRemaining: number,
  totalTime: number,
  mode: "work" | "short_break" | "long_break",
  isRunning: boolean,
): string {
  const clock = splitClock(timeRemaining).join(":")
  if (isRunning) return `${clock} · ${MODE_LABELS[mode]}`
  if (timeRemaining < totalTime) return `⏸ ${clock} · ${MODE_LABELS[mode]}`
  return BASE_TITLE
}
