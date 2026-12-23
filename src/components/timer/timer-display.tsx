"use client"

import { splitClock } from "@/lib/utils"
import { getTimerTheme, type TimerThemeType } from "@/lib/themes"
import type { TimerMode } from "@/lib/timer-persistence"
import { TimerModePicker } from "./timer-mode-picker"

interface TimerDisplayProps {
  timeRemaining: number
  mode: TimerMode
  onModeChange: (mode: TimerMode) => void
  timerTheme?: TimerThemeType
}

export function TimerDisplay({
  timeRemaining,
  mode,
  onModeChange,
  timerTheme = "default",
}: TimerDisplayProps) {
  const [displayMinutes, displaySeconds] = splitClock(timeRemaining)
  const minutesRemaining = Math.floor(timeRemaining / 60)

  return (
    <div className="flex flex-col items-center gap-6">
      <TimerModePicker mode={mode} onModeChange={onModeChange} className={getTimerTheme(timerTheme).label} />
      <span
        className="text-[4rem] sm:text-[8rem] md:text-[12rem] leading-none font-bold font-mono tabular-nums text-foreground"
        aria-hidden="true"
      >
        {displayMinutes}:{displaySeconds}
      </span>
      {/* Announce once per minute, not on every tick — a per-second live
          region would spam screen readers. */}
      <span className="sr-only" role="status">
        {minutesRemaining > 0
          ? `${minutesRemaining} minute${minutesRemaining === 1 ? "" : "s"} remaining`
          : "Less than a minute remaining"}
      </span>
    </div>
  )
}
