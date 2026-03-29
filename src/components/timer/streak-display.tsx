"use client"

import { trpc } from "@/lib/trpc"
import { Flame } from "lucide-react"
import { cn } from "@/lib/utils"

interface StreakDisplayProps {
  className?: string
}

export function StreakDisplay({ className }: StreakDisplayProps) {
  const { data } = trpc.stats.getStreak.useQuery(undefined, {
    refetchInterval: 60000, // refresh every minute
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
