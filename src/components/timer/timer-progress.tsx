"use client"

import { cn } from "@/lib/utils"

interface TimerProgressProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  isRunning?: boolean
}

export function TimerProgress({ timeRemaining, totalTime, mode, isRunning }: TimerProgressProps) {
  const progress = totalTime > 0 ? ((totalTime - timeRemaining) / totalTime) * 100 : 0

  const colorClass =
    mode === "work" ? "bg-primary" :
    mode === "short_break" ? "bg-emerald-500" :
    "bg-blue-500"

  const isNearEnd = progress > 80
  const showCat = isRunning && progress > 0

  return (
    <div className="w-full max-w-xs mx-auto mt-4">
      <div className="relative h-10">
        {showCat && (
          <img
            src="/img/cat_tap.gif"
            alt="running cat"
            className="absolute bottom-0 transition-all duration-300 ease-linear drop-shadow-sm"
            style={{
              left: `${Math.min(progress, 97)}%`,
              width: "40px",
              height: "40px",
              marginLeft: "-20px",
            }}
          />
        )}
      </div>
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
