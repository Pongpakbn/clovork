"use client"

import { trpc } from "@/lib/trpc"

export function DailyGoal() {
  const { data: stats } = trpc.stats.getToday.useQuery()
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity })

  const goal = settings?.dailyPomodoroGoal ?? 8
  const todayPomodoros = stats?.totalPomodoros ?? 0
  const progress = Math.min((todayPomodoros / goal) * 100, 100)
  const isComplete = todayPomodoros >= goal

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">
          Today: <span className={isComplete ? "text-green-500 font-semibold" : "font-medium"}>
            {todayPomodoros}/{goal}
          </span> pomodoros
        </span>
        {isComplete && <span className="text-green-500 text-xs">✓ Done!</span>}
      </div>
      <div className="w-48 h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isComplete ? "bg-green-500" : "bg-primary"
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}
