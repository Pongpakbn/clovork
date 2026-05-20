"use client"

import { cn } from "@/lib/utils"

interface TimerProgressProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
}

export function TimerProgress({ timeRemaining, totalTime, mode }: TimerProgressProps) {
  const progress = totalTime > 0 ? ((totalTime - timeRemaining) / totalTime) * 100 : 0

  const colorClass =
    mode === "work" ? "bg-primary" :
    mode === "short_break" ? "bg-emerald-500" :
    "bg-blue-500"

  const isNearEnd = progress > 80

  return (
    <div className="w-full max-w-xs mx-auto mt-4">
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300 ease-linear",
            colorClass,
            isNearEnd && "animate-pulse"
          )}
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>
    </div>
  )
}
