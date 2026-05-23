"use client"

import { useEffect, useState, useMemo } from "react"
import { useAuth } from "@/components/providers"
import { trpc } from "@/lib/trpc"
import { cn } from "@/lib/utils"
import { Target, TrendingUp } from "lucide-react"

export function TodayFocus() {
  const { user, isGuest } = useAuth()
  const [time, setTime] = useState<string | null>(null)
  const [greeting, setGreeting] = useState("")

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
    enabled: !isGuest,
  })

  const { data: todayStats } = trpc.stats.getToday.useQuery(undefined, {
    enabled: !isGuest,
  })

  const { data: columnsData } = trpc.columns.list.useQuery(undefined, {
    enabled: !isGuest,
  })

  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    {
      getNextPageParam: (p) => p.nextCursor,
      enabled: !isGuest,
    }
  )

  const clockFormat = settings?.clockFormat ?? "24h"

  useEffect(() => {
    function update() {
      const now = new Date()
      const h = now.getHours()
      setTime(now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: clockFormat === "12h",
      }))
      if (h < 12) setGreeting("Good morning")
      else if (h < 17) setGreeting("Good afternoon")
      else setGreeting("Good evening")
    }
    update()
    const interval = setInterval(update, 30_000)
    return () => clearInterval(interval)
  }, [clockFormat])

  const doneColumnIds = useMemo(() => {
    if (!columnsData) return new Set<string>()
    return new Set(
      columnsData
        .filter((c) => ["done", "completed", "finished"].includes(c.title.toLowerCase()))
        .map((c) => c.id)
    )
  }, [columnsData])

  const allTasks = useMemo(
    () => tasksData?.pages.flatMap((p) => p.items) ?? [],
    [tasksData]
  )

  const nextTask = useMemo(() => {
    return allTasks
      .filter((t) => !doneColumnIds.has(t.columnId))
      .find((t) => (t.pomodorosCompleted ?? 0) < (t.pomodorosEstimate ?? 1))
  }, [allTasks, doneColumnIds])

  const goal = settings?.dailyPomodoroGoal ?? 8
  const todayPomodoros = todayStats?.totalPomodoros ?? 0
  const todayMinutes = todayStats?.totalWorkMinutes ?? 0
  const progress = Math.min((todayPomodoros / goal) * 100, 100)
  const isGoalComplete = todayPomodoros >= goal

  return (
    <div className="select-none space-y-3">
      {/* Clock + Greeting */}
      <div className="flex flex-col">
        <span className="text-4xl sm:text-5xl md:text-7xl font-extralight tracking-tighter text-foreground/80 tabular-nums drop-shadow-2xl">
          {time ?? " "}
        </span>
        <div className="flex items-center gap-3 mt-2">
          <div className="h-px w-8 bg-primary/30" />
          <p className="text-sm text-foreground/70 font-light tracking-widest uppercase">
            {time != null ? `${greeting}${user?.name ? `, ${user.name}` : ""}` : " "}
          </p>
        </div>
      </div>

      {/* Today Progress */}
      {!isGuest && (
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Target className={cn("h-4 w-4", isGoalComplete ? "text-green-500" : "text-primary/60")} />
            <div className="flex items-baseline gap-1.5">
              <span className={cn("text-lg font-bold tabular-nums", isGoalComplete && "text-green-500")}>
                {todayPomodoros}
              </span>
              <span className="text-xs text-muted-foreground">/ {goal} pomodoros</span>
            </div>
            {todayMinutes > 0 && (
              <span className="text-xs text-muted-foreground ml-auto">
                {todayMinutes}m focused
              </span>
            )}
          </div>
          <div className="h-1 bg-muted rounded-full overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                isGoalComplete ? "bg-green-500" : "bg-primary"
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Next Action */}
      {!isGuest && nextTask && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <TrendingUp className="h-3.5 w-3.5 text-primary/60 shrink-0" />
          <span className="text-xs truncate">
            Next: <span className="text-foreground font-medium">{nextTask.title}</span>
          </span>
        </div>
      )}
    </div>
  )
}
