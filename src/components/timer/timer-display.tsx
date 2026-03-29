"use client"

import { cn } from "@/lib/utils"
import { timerThemes, type TimerTheme } from "@/lib/themes"

interface TimerDisplayProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  theme?: TimerTheme
}

export function TimerDisplay({
  timeRemaining,
  totalTime,
  mode,
  theme = "default",
}: TimerDisplayProps) {
  const minutes = Math.floor(timeRemaining / 60)
  const seconds = timeRemaining % 60
  const progress = totalTime > 0 ? (totalTime - timeRemaining) / totalTime : 0

  const themeColors = timerThemes[theme]

  const modeLabels: Record<string, string> = {
    work: "Focus Time",
    short_break: "Short Break",
    long_break: "Long Break",
  }

  const circumference = 2 * Math.PI * 120
  const strokeDashoffset = circumference * (1 - progress)

  // Build the dynamic arc color class based on mode + theme
  const getArcColor = () => {
    if (mode === "work") return themeColors.circle
    if (mode === "short_break") return "stroke-green-400"
    return "stroke-blue-400"
  }

  return (
    <div className={cn("flex flex-col items-center gap-4 bg-linear-to-b p-8 rounded-3xl", themeColors.bgGradient)}>
      <div className="relative">
        <svg className="w-72 h-72 -rotate-90" viewBox="0 0 260 260">
          {/* Background track */}
          <circle
            cx="130"
            cy="130"
            r="120"
            fill="none"
            strokeWidth="8"
            className={cn("opacity-30", themeColors.circleBg)}
          />
          {/* Progress arc */}
          <circle
            cx="130"
            cy="130"
            r="120"
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className={cn("transition-all duration-1000", getArcColor())}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("text-sm font-medium uppercase tracking-widest", themeColors.label)}>
            {modeLabels[mode]}
          </span>
          <span className={cn("text-6xl font-bold font-mono tabular-nums mt-1 text-foreground")}>
            {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
          </span>
        </div>
      </div>
    </div>
  )
}
