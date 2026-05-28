"use client"

import { useMemo } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Trophy, Clock, Target, TrendingUp, TrendingDown, Star, Zap, Lightbulb, ArrowUpRight, ArrowDownRight, Minus } from "lucide-react"
import { format } from "date-fns"

function InsightCard({ icon: Icon, color, text }: { icon: React.ElementType; color: string; text: string }) {
  return (
    <div className={`flex items-start gap-2 text-sm rounded-lg p-2.5 ${color}`}>
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <span>{text}</span>
    </div>
  )
}

function ChangeIndicator({ value }: { value: number }) {
  if (value > 0) return <span className="flex items-center gap-0.5 text-green-600 dark:text-green-400 text-xs font-medium"><ArrowUpRight className="h-3 w-3" />{value}%</span>
  if (value < 0) return <span className="flex items-center gap-0.5 text-red-600 dark:text-red-400 text-xs font-medium"><ArrowDownRight className="h-3 w-3" />{Math.abs(value)}%</span>
  return <span className="flex items-center gap-0.5 text-muted-foreground text-xs font-medium"><Minus className="h-3 w-3" />0%</span>
}

export function WeeklyReview() {
  const { data: review, isLoading } = trpc.stats.getWeekReview.useQuery()

  const weekRange = useMemo(() => {
    const now = new Date()
    const start = new Date(now.getTime() - 6 * 86400000)
    return {
      start: format(start, "MMM d"),
      end: format(now, "MMM d"),
      startDay: format(start, "EEE"),
      endDay: format(now, "EEE"),
    }
  }, [])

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
    comparison,
  } = review

  const focusHours = Math.floor(totalMinutes / 60)
  const focusMins = totalMinutes % 60

  const bestDayLabel = bestDay
    ? format(new Date(bestDay.date + "T12:00:00"), "EEEE")
    : null

  // Generate actionable insights
  const insights: { icon: React.ElementType; color: string; text: string }[] = []

  if (totalPomodoros > 0) {
    if (comparison.pomodoroChange > 0) {
      insights.push({
        icon: TrendingUp,
        color: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300",
        text: `You're up ${comparison.pomodoroChange}% from last week (${comparison.prevPomodoros} pomodoros). Keep the momentum going!`,
      })
    } else if (comparison.pomodoroChange < -10) {
      insights.push({
        icon: TrendingDown,
        color: "bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300",
        text: `Down ${Math.abs(comparison.pomodoroChange)}% from last week. Try scheduling specific focus blocks this week.`,
      })
    }

    if (daysWithSessions < 5 && daysWithSessions > 0) {
      insights.push({
        icon: Lightbulb,
        color: "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300",
        text: `You focused on ${daysWithSessions} of 7 days. Aim for at least 5 active days to build a strong habit.`,
      })
    }

    if (daysWithSessions >= 6) {
      insights.push({
        icon: Star,
        color: "bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300",
        text: `${daysWithSessions} active days this week — excellent consistency! You're building a solid routine.`,
      })
    }

    if (bestDayLabel && bestDay && bestDay.pomodoros > avgPerDay * 1.5) {
      insights.push({
        icon: Target,
        color: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300",
        text: `${bestDayLabel} was your strongest day. Schedule your hardest tasks on ${bestDayLabel}s.`,
      })
    }

    if (peakHourLabel) {
      insights.push({
        icon: Zap,
        color: "bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300",
        text: `Your peak focus window is ${peakHourLabel}. Protect this time from meetings and distractions.`,
      })
    }

    if (avgPerDay >= 8) {
      insights.push({
        icon: Trophy,
        color: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300",
        text: `Averaging ${avgPerDay} pomodoros per active day — you're on fire! Consider raising your daily goal.`,
      })
    } else if (avgPerDay > 0 && avgPerDay < 4) {
      insights.push({
        icon: Lightbulb,
        color: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300",
        text: `Try starting with just 4 pomodoros tomorrow. Small consistent steps beat occasional big days.`,
      })
    }

    if (insights.length === 0) {
      insights.push({
        icon: TrendingUp,
        color: "bg-muted/50 text-muted-foreground",
        text: `You averaged ${avgPerDay} pomodoros per active day. Try to increase by 1 next week!`,
      })
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">This Week</CardTitle>
          <span className="text-xs text-muted-foreground">
            {weekRange.start} – {weekRange.end}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary row with comparison */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Target className="h-4 w-4 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xl font-bold">{totalPomodoros}</p>
                <ChangeIndicator value={comparison.pomodoroChange} />
              </div>
              <p className="text-xs text-muted-foreground">pomodoros</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900">
              <Clock className="h-4 w-4 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xl font-bold">{focusHours}h {focusMins}m</p>
                <ChangeIndicator value={comparison.minutesChange} />
              </div>
              <p className="text-xs text-muted-foreground">focused</p>
            </div>
          </div>
        </div>

        {/* Actionable Insights */}
        {totalPomodoros > 0 && insights.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Lightbulb className="h-3 w-3" /> Insights
            </p>
            {insights.slice(0, 3).map((insight, i) => (
              <InsightCard key={i} icon={insight.icon} color={insight.color} text={insight.text} />
            ))}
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
              <span>{weekRange.startDay}</span>
              <span>{weekRange.endDay}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
