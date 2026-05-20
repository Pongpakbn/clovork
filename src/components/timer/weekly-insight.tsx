"use client"

import { trpc } from "@/lib/trpc"
import { Lightbulb, TrendingUp, TrendingDown, Minus } from "lucide-react"
import { cn } from "@/lib/utils"

export function WeeklyInsight() {
  const { data } = trpc.stats.getWeekReview.useQuery(undefined, {
    staleTime: 5 * 60_000,
  })

  if (!data || data.totalPomodoros === 0) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-border/50 bg-muted/30 backdrop-blur-sm px-4 py-3 max-w-md">
        <div className="mt-0.5 rounded-lg bg-amber-500/10 p-1.5">
          <Lightbulb className="h-4 w-4 text-amber-500" />
        </div>
        <div className="flex-1 space-y-1">
          <p className="text-sm font-medium">Your insights will appear here</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Complete a few sessions this week and we'll show you patterns, peak hours, and weekly trends.
          </p>
        </div>
      </div>
    )
  }

  const hours = Math.floor(data.totalMinutes / 60)
  const mins = data.totalMinutes % 60
  const timeStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`

  const bestDayStr = data.bestDay && data.bestDay.pomodoros > 0
    ? new Date(data.bestDay.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long" })
    : null

  const changeIcon = data.comparison.pomodoroChange > 0
    ? TrendingUp
    : data.comparison.pomodoroChange < 0
      ? TrendingDown
      : Minus
  const ChangeIcon = changeIcon

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border/50 bg-muted/30 backdrop-blur-sm px-4 py-3 max-w-md">
      <div className="mt-0.5 rounded-lg bg-amber-500/10 p-1.5">
        <Lightbulb className="h-4 w-4 text-amber-500" />
      </div>
      <div className="flex-1 space-y-1">
        <p className="text-sm font-medium">This week</p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {data.totalPomodoros} sessions, {timeStr}
          {bestDayStr && data.peakHourLabel && (
            <> &middot; You focus best on <span className="text-foreground font-medium">{bestDayStr}</span> around <span className="text-foreground font-medium">{data.peakHourLabel}</span></>
          )}
        </p>
        {data.comparison.pomodoroChange !== 0 && (
          <div className={cn(
            "flex items-center gap-1 text-xs",
            data.comparison.pomodoroChange > 0 ? "text-emerald-500" : "text-red-400"
          )}>
            <ChangeIcon className="h-3 w-3" />
            <span>{Math.abs(data.comparison.pomodoroChange)}% vs last week</span>
          </div>
        )}
      </div>
    </div>
  )
}
