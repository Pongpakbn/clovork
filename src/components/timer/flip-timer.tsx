"use client"

import { cn } from "@/lib/utils"
import { timerThemes, type TimerTheme } from "@/lib/themes"
import { FlipDigit } from "./flip-digit"

interface FlipTimerProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  isStopwatch?: boolean
  elapsed?: number
  theme?: TimerTheme
}

export function FlipTimer({
  timeRemaining,
  totalTime,
  mode,
  isStopwatch = false,
  elapsed = 0,
  theme = "default",
}: FlipTimerProps) {
  const displayMinutes = isStopwatch
    ? Math.floor(elapsed / 60)
    : Math.floor(timeRemaining / 60)
  const displaySeconds = isStopwatch
    ? elapsed % 60
    : timeRemaining % 60

  const themeColors = timerThemes[theme]

  const modeLabels: Record<string, string> = {
    work: "Focus Time",
    short_break: "Short Break",
    long_break: "Long Break",
  }

  const stopwatchLabel: Record<string, string> = {
    work: "Focusing",
    short_break: "Break",
    long_break: "Long Break",
  }

  const min1 = Math.floor(displayMinutes / 10)
  const min2 = displayMinutes % 10
  const sec1 = Math.floor(displaySeconds / 10)
  const sec2 = displaySeconds % 10

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-6 p-8 rounded-3xl",
        themeColors.bgGradient
      )}
    >
      <span
        className={cn(
          "text-sm font-medium uppercase tracking-widest",
          themeColors.label
        )}
      >
        {isStopwatch ? stopwatchLabel[mode] : modeLabels[mode]}
      </span>

      <div className="flex items-center gap-2">
        {/* Minutes tens */}
        <FlipDigit value={min1} theme={themeColors} />
        {/* Minutes ones */}
        <FlipDigit value={min2} theme={themeColors} />

        {/* Colon separator */}
        <div className="flex flex-col gap-8 h-24 items-center justify-center px-1">
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: "currentColor" }}
          />
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: "currentColor" }}
          />
        </div>

        {/* Seconds tens */}
        <FlipDigit value={sec1} theme={themeColors} />
        {/* Seconds ones */}
        <FlipDigit value={sec2} theme={themeColors} />
      </div>
    </div>
  )
}
