"use client"

import { trpc } from "@/lib/trpc"
import { Flame } from "lucide-react"
import { cn } from "@/lib/utils"

interface StreakDisplayProps {
  className?: string
}

export function StreakDisplay({ className }: StreakDisplayProps) {
  const utils = trpc.useUtils()
  const { data } = trpc.stats.getStreak.useQuery(undefined, {
    // Streak only changes on session complete — event-driven via invalidate() in use-timer
    staleTime: Infinity,
  })

  const streak = data?.streak ?? 0

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-sm font-semibold",
        streak > 0 ? "text-orange-500" : "text-muted-foreground",
        className
      )}
    >
      <Flame className={cn("h-4 w-4", streak > 0 && "fill-orange-500")} />
      <span>{streak} day streak</span>
    </div>
  )
}
