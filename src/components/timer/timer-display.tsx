"use client"

import { cn } from "@/lib/utils"
import { timerThemes, type TimerTheme } from "@/lib/themes"


interface TimerDisplayProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  isStopwatch?: boolean
  elapsed?: number
  theme?: TimerTheme
}

export function TimerDisplay({
  timeRemaining,
  totalTime,
  mode,
  isStopwatch = false,
  elapsed = 0,
  theme = "default",
}: TimerDisplayProps) {
  const displayMinutes = isStopwatch
    ? Math.floor(elapsed / 60)
    : Math.floor(timeRemaining / 60)
  const displaySeconds = isStopwatch
    ? elapsed % 60
    : timeRemaining % 60

  const themeColors = timerThemes[theme]

  return (
    <span
      className="text-[12rem] leading-none font-bold font-mono tabular-nums text-foreground"
      aria-live="polite"
      aria-label={`${displayMinutes} minutes ${displaySeconds} seconds remaining`}
    >
      {String(displayMinutes).padStart(2, "0")}:{String(displaySeconds).padStart(2, "0")}
    </span>
  )
}
