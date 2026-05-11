"use client"

import { trpc } from "@/lib/trpc"
import { cn } from "@/lib/utils"

export function DailyGoal() {
  const { data: stats } = trpc.stats.getToday.useQuery()
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity })

  const goal = settings?.dailyPomodoroGoal ?? 8
  const todayPomodoros = stats?.totalPomodoros ?? 0
  const progress = Math.min((todayPomodoros / goal) * 100, 100)
  const isComplete = todayPomodoros >= goal

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline gap-1.5">
        <span className={cn("text-2xl font-bold", isComplete && "text-green-500")}>
          {todayPomodoros}
        </span>
        <span className="text-xs text-muted-foreground">/ {goal}</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            isComplete ? "bg-green-500" : "bg-primary"
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}
