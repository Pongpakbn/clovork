"use client"

import { useMemo } from "react"
import { cn, splitClock } from "@/lib/utils"
import { getTimerTheme, type TimerThemeType } from "@/lib/themes"
import { FlipDigit } from "./flip-digit"

interface FlipTimerProps {
  timeRemaining: number
  mode: "work" | "short_break" | "long_break"
  isRunning?: boolean
  showLabel?: boolean
  timerTheme?: TimerThemeType
}

export function FlipTimer({
  timeRemaining,
  mode,
  isRunning = false,
  showLabel = true,
  timerTheme = "default",
}: FlipTimerProps) {
  const [displayMinutes, displaySeconds] = splitClock(timeRemaining)

  const modeLabels: Record<string, string> = {
    work: "Focus Time",
    short_break: "Short Break",
    long_break: "Long Break",
  }

  const min1 = Number(displayMinutes[0])
  const min2 = Number(displayMinutes[1])
  const sec1 = Number(displaySeconds[0])
  const sec2 = Number(displaySeconds[1])

  // Stable identity for the memoized FlipDigit children — getTimerTheme
  // returns a fresh object per call, which would defeat their memoization.
  const theme = useMemo(() => getTimerTheme(timerTheme), [timerTheme])

  return (
    <div className="flex flex-col items-center gap-6">
      {showLabel && (
        <span
          className={cn(
            "text-xs font-semibold uppercase tracking-[0.25em] text-center",
            theme.label
          )}
        >
          {modeLabels[mode]}
        </span>
      )}

      <div className="flex items-center justify-center gap-2 md:gap-3">
        <FlipDigit value={min1} theme={theme} />
        <FlipDigit value={min2} theme={theme} />

        <div className="flex flex-col items-center justify-center gap-3 px-1 md:px-2">
          {[0, 1].map(dot => (
            <div
              key={dot}
              className="rounded-full transition-all duration-500"
              style={{
                width: "clamp(4px, 0.6vw, 8px)",
                height: "clamp(4px, 0.6vw, 8px)",
                backgroundColor: theme.digitColor,
                opacity: isRunning ? 1 : 0.4,
              }}
            />
          ))}
        </div>

        <FlipDigit value={sec1} theme={theme} />
        <FlipDigit value={sec2} theme={theme} />
      </div>
    </div>
  )
}
