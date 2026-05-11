"use client"

import { cn } from "@/lib/utils"
import { timerThemes, type TimerTheme } from "@/lib/themes"

const TIMER_RADIUS = 175
const CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS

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
  const progress = isStopwatch
    ? totalTime > 0 ? Math.min(elapsed / totalTime, 1) : 0
    : totalTime > 0 ? (totalTime - timeRemaining) / totalTime : 0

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

  const strokeDashoffset = CIRCUMFERENCE * (1 - progress)

  const getArcColor = () => {
    if (mode === "work") return themeColors.circle
    if (mode === "short_break") return "stroke-green-400"
    return "stroke-blue-400"
  }

  return (
    <div className={cn("flex flex-col items-center gap-4 bg-linear-to-b p-10 rounded-3xl shadow-lg", themeColors.bgGradient)}>
      <div className="relative">
        <svg className="w-105 h-105 -rotate-90" viewBox="0 0 380 380">
          {/* Background track */}
          <circle
            cx="190"
            cy="190"
            r={TIMER_RADIUS}
            fill="none"
            strokeWidth="8"
            className={cn("opacity-30", themeColors.circleBg)}
          />
          {/* Progress arc */}
          <circle
            cx="190"
            cy="190"
            r={TIMER_RADIUS}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className={cn(getArcColor())}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("text-sm font-medium uppercase tracking-widest", themeColors.label)}>
            {isStopwatch ? stopwatchLabel[mode] : modeLabels[mode]}
          </span>
          <span
            className={cn("text-8xl font-bold font-mono tabular-nums mt-1", themeColors.accent)}
            aria-live="polite"
            aria-label={`${displayMinutes} minutes ${displaySeconds} seconds remaining`}
          >
            {String(displayMinutes).padStart(2, "0")}:{String(displaySeconds).padStart(2, "0")}
          </span>
          {/* Time label */}
          <span className={cn("text-xs mt-1", themeColors.label)}>
            {isStopwatch ? "elapsed" : "remaining"}
          </span>
        </div>
      </div>
    </div>
  )
}
