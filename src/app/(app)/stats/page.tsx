"use client"

import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format } from "date-fns"
import { Flame, Clock, Target, Trophy } from "lucide-react"

export default function StatsPage() {
  const { data: today } = trpc.stats.getToday.useQuery()
  const { data: week = [] } = trpc.stats.getWeek.useQuery()
  const { data: streakData } = trpc.stats.getStreak.useQuery()

  const weekTotal = week.reduce((acc, day) => acc + (day.totalPomodoros ?? 0), 0)
  const weekMinutes = week.reduce((acc, day) => acc + (day.totalWorkMinutes ?? 0), 0)

  const maxPomodoros = Math.max(...week.map(d => d.totalPomodoros ?? 0), 1)
  const dayLabels = week.map(d => format(new Date(d.date), "EEE"))

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Statistics</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track your productivity over time
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Streak card */}
        <Card className={streakData?.streak ? "border-orange-200 dark:border-orange-900" : ""}>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Flame className={streakData?.streak ? "h-4 w-4 text-orange-500 fill-orange-500" : "h-4 w-4 text-muted-foreground"} />
              <span className="text-xs font-medium">Current Streak</span>
            </div>
            <p className="text-3xl font-bold">{streakData?.streak ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {streakData?.streak === 1 ? "day" : "days"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Flame className="h-4 w-4 text-orange-500" />
              <span className="text-xs font-medium">Today</span>
            </div>
            <p className="text-3xl font-bold">{today?.totalPomodoros ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {(today?.totalWorkMinutes ?? 0) > 0
                ? `${today?.totalWorkMinutes} min focused`
                : "No sessions yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Target className="h-4 w-4 text-blue-500" />
              <span className="text-xs font-medium">This Week</span>
            </div>
            <p className="text-3xl font-bold">{weekTotal}</p>
            <p className="text-xs text-muted-foreground">
              {weekMinutes > 0 ? `${Math.round(weekMinutes / 60)}h ${weekMinutes % 60}m` : "No sessions yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Clock className="h-4 w-4 text-green-500" />
              <span className="text-xs font-medium">Avg / Day</span>
            </div>
            <p className="text-3xl font-bold">
              {weekTotal > 0 ? (weekTotal / 7).toFixed(1) : "0"}
            </p>
            <p className="text-xs text-muted-foreground">sessions / day</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Trophy className="h-4 w-4 text-yellow-500" />
              <span className="text-xs font-medium">Best Day</span>
            </div>
            <p className="text-3xl font-bold">
              {week.length > 0 ? Math.max(...week.map(d => d.totalPomodoros ?? 0)) : 0}
            </p>
            <p className="text-xs text-muted-foreground">sessions this week</p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Last 7 Days</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-2 h-48">
            {week.map((day, i) => {
              const height = maxPomodoros > 0
                ? ((day.totalPomodoros ?? 0) / maxPomodoros) * 100
                : 0
              const isToday = i === week.length - 1

              return (
                <div key={day.id} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex flex-col items-center justify-end h-36">
                    <div
                      className={`w-full max-w-12 rounded-t-md transition-all ${
                        isToday
                          ? "bg-primary"
                          : "bg-muted-foreground/20"
                      }`}
                      style={{ height: `${Math.max(height, 4)}%` }}
                    />
                  </div>
                  <span className={`text-xs ${isToday ? "font-bold" : "text-muted-foreground"}`}>
                    {dayLabels[i]}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {day.totalPomodoros ?? 0}
                  </span>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Daily breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Daily Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {week.slice().reverse().map(day => (
              <div
                key={day.id}
                className="flex items-center justify-between py-2 border-b last:border-0"
              >
                <div>
                  <p className="font-medium text-sm">
                    {format(new Date(day.date), "EEEE, MMM d")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {(day.totalWorkMinutes ?? 0) > 0
                      ? `${day.totalWorkMinutes} minutes of focused work`
                      : "No sessions"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold">{day.totalPomodoros ?? 0}</span>
                  <p className="text-xs text-muted-foreground">sessions</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
