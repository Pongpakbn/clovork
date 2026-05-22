"use client"

import { cn } from "@/lib/utils"
import { timerThemes, type TimerTheme } from "@/lib/themes"
import { FlipDigit } from "./flip-digit"

interface FlipTimerProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  theme?: TimerTheme
  isRunning?: boolean
  showLabel?: boolean
}

export function FlipTimer({
  timeRemaining,
  totalTime,
  mode,
  theme = "default",
  isRunning = false,
  showLabel = true,
}: FlipTimerProps) {
  const displayMinutes = Math.floor(timeRemaining / 60)
  const displaySeconds = timeRemaining % 60

  const themeColors = timerThemes[theme] ?? timerThemes.default

  const modeLabels: Record<string, string> = {
    work: "Focus Time",
    short_break: "Short Break",
    long_break: "Long Break",
  }

  const min1 = Math.floor(displayMinutes / 10)
  const min2 = displayMinutes % 10
  const sec1 = Math.floor(displaySeconds / 10)
  const sec2 = displaySeconds % 10

  return (
    <div className="flex flex-col items-center gap-6">
      {showLabel && (
        <span
          className={cn(
            "text-xs font-semibold uppercase tracking-[0.25em] text-center",
            themeColors.label
          )}
        >
          {modeLabels[mode]}
        </span>
      )}

      <div className="flex items-center justify-center gap-2 md:gap-3">
        {/* Minutes Tens */}
        <FlipDigit value={min1} theme={themeColors} />
        {/* Minutes Ones */}
        <FlipDigit value={min2} theme={themeColors} />

        {/* Colon Separator */}
        <div className="flex flex-col items-center justify-center gap-3 px-1 md:px-2">
          <div
            className="rounded-full transition-all duration-500"
            style={{
              width: "clamp(4px, 0.6vw, 8px)",
              height: "clamp(4px, 0.6vw, 8px)",
              backgroundColor: themeColors.digitColor,
              opacity: isRunning ? 1 : 0.4,
            }}
          />
          <div
            className="rounded-full transition-all duration-500"
            style={{
              width: "clamp(4px, 0.6vw, 8px)",
              height: "clamp(4px, 0.6vw, 8px)",
              backgroundColor: themeColors.digitColor,
              opacity: isRunning ? 1 : 0.4,
            }}
          />
        </div>

        {/* Seconds Tens */}
        <FlipDigit value={sec1} theme={themeColors} />
        {/* Seconds Ones */}
        <FlipDigit value={sec2} theme={themeColors} />
      </div>
    </div>
  )
}
