"use client"

import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Trophy, Clock, Target, TrendingUp, Star, Zap } from "lucide-react"
import { format } from "date-fns"

export function WeeklyReview() {
  const { data: review, isLoading } = trpc.stats.getWeekReview.useQuery()

  if (isLoading || !review) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">This Week</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-12 bg-muted rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  const {
    totalPomodoros,
    totalMinutes,
    daysWithSessions,
    avgPerDay,
    bestDay,
    peakHourLabel,
    dailyBreakdown,
  } = review

  const focusHours = Math.floor(totalMinutes / 60)
  const focusMins = totalMinutes % 60

  const bestDayLabel = bestDay
    ? format(new Date(bestDay.date + "T12:00:00"), "EEEE")
    : null

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">This Week</CardTitle>
          <span className="text-xs text-muted-foreground">
            {format(new Date(), "MMM d")} – {format(new Date(Date.now() - 6 * 86400000), "MMM d")}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Target className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xl font-bold">{totalPomodoros}</p>
              <p className="text-xs text-muted-foreground">pomodoros</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900">
              <Clock className="h-4 w-4 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-xl font-bold">{focusHours}h {focusMins}m</p>
              <p className="text-xs text-muted-foreground">focused</p>
            </div>
          </div>
        </div>

        {/* Insights */}
        {totalPomodoros > 0 && (
          <div className="space-y-2">
            {bestDay && (
              <div className="flex items-center gap-2 text-sm bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-2">
                <Trophy className="h-4 w-4 text-yellow-600" />
                <span>
                  Best day: <strong>{bestDayLabel}</strong> ({bestDay.pomodoros} pomodoros)
                </span>
              </div>
            )}
            {peakHourLabel && (
              <div className="flex items-center gap-2 text-sm bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2">
                <Zap className="h-4 w-4 text-blue-600" />
                <span>
                  Peak focus: <strong>{peakHourLabel}</strong>
                </span>
              </div>
            )}
            {avgPerDay > 0 && (
              <div className="flex items-center gap-2 text-sm bg-muted/50 rounded-lg p-2">
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                <span>
                  Avg <strong>{avgPerDay}</strong> pomodoros / active day · {daysWithSessions} active days
                </span>
              </div>
            )}
          </div>
        )}

        {totalPomodoros === 0 && (
          <div className="text-center py-6 text-muted-foreground text-sm">
            <Star className="h-6 w-6 mx-auto mb-2 opacity-30" />
            No sessions this week. Start your first pomodoro!
          </div>
        )}

        {/* Mini bar chart */}
        {dailyBreakdown.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">Daily breakdown</p>
            <div className="flex items-end gap-1 h-12">
              {dailyBreakdown.map(day => {
                const max = Math.max(...dailyBreakdown.map(d => d.totalPomodoros), 1)
                const height = (day.totalPomodoros / max) * 100
                return (
                  <div key={day.id} className="flex-1 flex flex-col items-center gap-0.5">
                    <div
                      className="w-full rounded-t-sm bg-primary/60 hover:bg-primary transition-colors"
                      style={{ height: `${Math.max(height, 2)}%` }}
                      title={`${day.totalPomodoros} pomodoros`}
                    />
                  </div>
                )
              })}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{format(new Date(Date.now() - 6 * 86400000), "EEE")}</span>
              <span>{format(new Date(), "EEE")}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
