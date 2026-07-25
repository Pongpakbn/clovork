"use client"

import { useStatStreak } from "@/lib/store"
import { cn } from "@/lib/utils"

interface StreakDisplayProps {
  className?: string
}

export function StreakDisplay({ className }: StreakDisplayProps) {
  const { data } = useStatStreak()

  const streak = data?.streak ?? 0

  return (
    <div className={cn("flex items-baseline gap-1.5", className)}>
      <span className={cn("text-2xl font-bold", streak > 0 ? "text-orange-500" : "text-foreground")}>
        {streak}
      </span>
      <span className="text-xs text-muted-foreground">days</span>
    </div>
  )
}
